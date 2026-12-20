// Small SVG charts that replace the Plotly figures. Hover titles stand in for Plotly tooltips.
import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { money0f, monthYearShort } from '../core/format';

export interface Segment { label: string; value: number; color: string }

/** Cash-flow strip: one stacked horizontal bar with a legend (cashflow_breakdown_chart). */
@Component({
  selector: 'app-stack-bar',
  template: `
    <ul class="legend">
      @for (s of shown(); track s.label) {
        <li><i [style.background]="s.color"></i>{{ s.label }} <b>{{ fmt(s.value) }}</b></li>
      }
    </ul>
    <div class="strip" role="img" [attr.aria-label]="aria()">
      @for (s of shown(); track s.label) {
        <span [style.flex-grow]="s.value" [style.background]="s.color" [title]="s.label + ': ' + fmt(s.value)"></span>
      }
    </div>
    <div class="axis"><span>$0</span><span>{{ fmt(max()) }}</span></div>
  `,
  styles: `
    .legend { list-style: none; margin: 0 0 10px; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; color: var(--ink-2); }
    .legend b { color: var(--ink); font-weight: 600; }
    i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
    .strip { display: flex; height: 22px; border-radius: 6px; overflow: hidden; background: var(--rule-2); }
    .strip span { flex-basis: 0; min-width: 2px; transition: flex-grow .6s var(--ease-out); }
    .axis { display: flex; justify-content: space-between; font-size: 12px; color: var(--ink-3); margin-top: 4px; }
  `,
})
export class StackBar {
  readonly segments = input.required<Segment[]>();
  readonly shown = computed(() => this.segments().filter((s) => s.value > 0));
  readonly max = computed(() => this.shown().reduce((t, s) => t + s.value, 0));
  readonly aria = computed(() => this.shown().map((s) => `${s.label} ${money0f(s.value)}`).join(', '));
  fmt = money0f;
}

/** Donut with center total (spending_mix_donut). Slices are real ring-segment paths, eased in JS, so they always meet exactly. */
@Component({
  selector: 'app-donut',
  template: `
    <div class="wrap">
      <svg viewBox="0 0 120 120" role="img" [attr.aria-label]="title()">
        @if (arcs().length === 0) {
          <circle cx="60" cy="60" r="44" fill="none" stroke="var(--line)" stroke-width="18" />
        }
        @for (a of arcs(); track a.label) {
          <path class="arc" [attr.d]="a.d" [attr.fill]="a.color"
            [class.dim]="hover() && hover() !== a.label" [class.lift]="hover() === a.label"
            (mouseenter)="hover.set(a.label)" (mouseleave)="hover.set(null)">
            <title>{{ a.label }}: {{ fmt(a.value) }} ({{ a.pct }}%)</title>
          </path>
        }
        <text x="60" y="57" text-anchor="middle" class="t1">{{ fmt(total()) }}</text>
        <text x="60" y="71" text-anchor="middle" class="t2">per month</text>
      </svg>
      <ul>
        @for (a of legend(); track a.label) {
          <li [class.dim]="hover() && hover() !== a.label" (mouseenter)="hover.set(a.label)" (mouseleave)="hover.set(null)">
            <i [style.background]="a.color"></i><span>{{ a.label }}</span><b>{{ hover() === a.label ? fmt(a.value) : a.pct + '%' }}</b>
          </li>
        } @empty {
          <li class="muted">Nothing to show yet</li>
        }
      </ul>
    </div>
  `,
  styles: `
    .wrap { display: flex; gap: 16px; align-items: center; }
    svg { width: 124px; flex: none; overflow: visible; }
    .t1 { font: 600 13px var(--font-num); fill: var(--ink); }
    .t2 { font-size: 8px; fill: var(--ink-3); }
    ul { list-style: none; margin: 0; padding: 0; font-size: 13px; flex: 1; min-width: 0; }
    li { display: flex; align-items: center; gap: 6px; padding: 2px 0; transition: opacity .2s; cursor: default; }
    li span { flex: 1; color: var(--ink-2); }
    i { width: 10px; height: 10px; border-radius: 3px; flex: none; }
    .arc { transform-origin: 60px 60px; transition: opacity .2s, transform .25s var(--ease-spring); cursor: pointer; }
    .arc.dim, li.dim { opacity: .3; }
    .arc.lift { transform: scale(1.06); }
  `,
})
export class Donut {
  readonly segments = input.required<Segment[]>();
  readonly title = input('Breakdown');
  readonly hover = signal<string | null>(null);
  fmt = money0f;

  private readonly target = computed(() => this.segments().filter((s) => s.value > 0));
  readonly total = computed(() => this.target().reduce((t, s) => t + s.value, 0));
  /** Values on screen, eased toward the real ones so slices grow and shrink together. */
  private readonly shown = signal<Record<string, number>>({});

  readonly legend = computed(() => {
    const total = this.total();
    return this.target().map((s) => ({ ...s, pct: Math.round((s.value / total) * 100) }));
  });

  readonly arcs = computed(() => {
    const shown = this.shown();
    const segs = this.target().map((s) => ({ ...s, v: shown[s.label] ?? 0 })).filter((s) => s.v > 0);
    const total = segs.reduce((t, s) => t + s.v, 0);
    const realTotal = this.total();
    let a0 = 0;
    return segs.map((s) => {
      const sweep = (s.v / total) * Math.PI * 2;
      const arc = { ...s, d: ringPath(a0, a0 + sweep), pct: Math.round((s.value / realTotal) * 100) };
      a0 += sweep;
      return arc;
    });
  });

  private raf = 0;

  constructor() {
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    effect(() => {
      const goal: Record<string, number> = {};
      for (const s of this.target()) goal[s.label] = s.value;
      const from = untracked(this.shown);
      cancelAnimationFrame(this.raf);
      if (reduce || Object.keys(from).length === 0) {
        this.shown.set(goal);
        return;
      }
      const keys = new Set([...Object.keys(from), ...Object.keys(goal)]);
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - t0) / 600));
        const e = 1 - (1 - p) ** 3;
        const next: Record<string, number> = {};
        for (const k of keys) next[k] = (from[k] ?? 0) + ((goal[k] ?? 0) - (from[k] ?? 0)) * e;
        this.shown.set(p === 1 ? goal : next);
        if (p < 1) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.raf));
  }
}

/** A ring segment from angle a0 to a1 (radians, 0 = 12 o'clock, clockwise), radius 35 to 53. */
function ringPath(a0: number, a1: number): string {
  const R = 53;
  const r = 35;
  // A full ring can't be one arc; split it in two.
  if (a1 - a0 >= Math.PI * 2 - 1e-6) return ringPath(0, Math.PI) + ' ' + ringPath(Math.PI, Math.PI * 2);
  const pt = (rad: number, a: number) => [60 + rad * Math.sin(a), 60 - rad * Math.cos(a)].map((n) => n.toFixed(3)).join(' ');
  const large = a1 - a0 > Math.PI ? 1 : 0;
  return `M${pt(R, a0)} A${R} ${R} 0 ${large} 1 ${pt(R, a1)} L${pt(r, a1)} A${r} ${r} 0 ${large} 0 ${pt(r, a0)}Z`;
}

export interface HBarItem { label: string; value: number; note?: string; color?: string }

/** Labeled horizontal bars (top_expenses_bar, debt_payoff_order_chart). */
@Component({
  selector: 'app-hbars',
  template: `
    @for (b of bars(); track $index) {
      <div class="row" [title]="b.label + ': ' + fmt(b.value) + (b.note ? ' · ' + b.note : '')">
        <span class="lbl">@if (numbered()) {<em>{{ $index + 1 }}</em>}{{ b.label }}</span>
        <span class="track"><span class="bar" [style.width.%]="b.w" [style.background]="b.color || color()"></span></span>
        <span class="val">{{ fmt(b.value) }}@if (b.note) {<small>{{ b.note }}</small>}</span>
      </div>
    } @empty {
      <p class="muted small">{{ empty() }}</p>
    }
  `,
  styles: `
    .row { display: grid; grid-template-columns: minmax(90px, 38%) 1fr auto; gap: 10px; align-items: center; padding: 4px 0; font-size: 13px; }
    .lbl { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-2); }
    em { font-style: normal; display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; background: var(--rule-2); color: var(--ink); font-size: 11px; margin-right: 6px; }
    .track { height: 12px; background: var(--rule-2); border-radius: 4px; overflow: hidden; }
    .bar { display: block; height: 100%; border-radius: 4px; transition: width .6s var(--ease-out); }
    .val { font-weight: 600; text-align: right; white-space: nowrap; }
    small { font-weight: 400; color: var(--ink-3); margin-left: 6px; }
  `,
})
export class HBars {
  readonly items = input.required<HBarItem[]>();
  readonly color = input('var(--c-living)');
  readonly numbered = input(false);
  readonly empty = input('Nothing to show yet.');
  readonly bars = computed(() => {
    const max = Math.max(1, ...this.items().map((i) => i.value));
    return this.items().map((i) => ({ ...i, w: (i.value / max) * 100 }));
  });
  fmt = money0f;
}

export interface PairItem { label: string; a: number; b: number }

/** Two bars per row on independent scales, since a balance dwarfs its payment (debt_payments_vs_balances). */
@Component({
  selector: 'app-pair-bars',
  template: `
    @if (rows().length) {
      <div class="key"><span><i class="a"></i>{{ aLabel() }}</span><span><i class="b"></i>{{ bLabel() }}</span></div>
    }
    @for (r of rows(); track $index) {
      <div class="row">
        <span class="lbl">{{ r.label }}</span>
        <span class="bars">
          <span class="line" [title]="aLabel() + ': ' + fmt(r.a)"><span class="a" [style.width.%]="r.wa"></span><b>{{ fmt(r.a) }}</b></span>
          <span class="line" [title]="bLabel() + ': ' + fmt(r.b)"><span class="b" [style.width.%]="r.wb"></span><b>{{ fmt(r.b) }}</b></span>
        </span>
      </div>
    } @empty {
      <p class="muted small">{{ empty() }}</p>
    }
  `,
  styles: `
    .key { display: flex; gap: 14px; font-size: 12px; color: var(--ink-2); margin-bottom: 6px; }
    i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
    .a { background: var(--c-debt); } .b { background: var(--c-balance); }
    .row { display: grid; grid-template-columns: minmax(90px, 32%) 1fr; gap: 10px; align-items: center; padding: 5px 0; font-size: 13px; border-top: 1px solid var(--rule-2); }
    .lbl { color: var(--ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .bars { display: grid; gap: 3px; }
    .line { display: flex; align-items: center; gap: 8px; }
    .line > span { display: block; height: 9px; border-radius: 3px; min-width: 2px; transition: width .6s var(--ease-out); }
    b { font-weight: 600; font-size: 12px; white-space: nowrap; }
  `,
})
export class PairBars {
  readonly items = input.required<PairItem[]>();
  readonly aLabel = input('A');
  readonly bLabel = input('B');
  readonly empty = input('Nothing to show yet.');
  readonly rows = computed(() => {
    const ma = Math.max(1, ...this.items().map((i) => i.a));
    const mb = Math.max(1, ...this.items().map((i) => i.b));
    return this.items().map((i) => ({ ...i, wa: (i.a / ma) * 80, wb: (i.b / mb) * 80 }));
  });
  fmt = money0f;
}

/** Half-circle gauge, 0 to 60% (debt_burden_indicator). */
@Component({
  selector: 'app-gauge',
  template: `
    <svg viewBox="0 0 200 136" role="img" [attr.aria-label]="value().toFixed(1) + ' percent'">
      @for (b of bands; track b.from) {
        <path [attr.d]="arc(b.from, b.to)" [attr.stroke]="b.color" stroke-width="14" fill="none" opacity=".35" />
      }
      <g class="needle" [style.transform]="'rotate(' + angle() + 'deg)'"><line x1="100" y1="100" x2="34" y2="100" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" /></g>
      <circle cx="100" cy="100" r="5" fill="var(--ink)" />
      <text x="100" y="132" text-anchor="middle" class="v">{{ value().toFixed(1) }}%</text>
      <text x="18" y="114" text-anchor="middle" class="t">0</text>
      <text x="182" y="114" text-anchor="middle" class="t">{{ max }}%</text>
    </svg>
  `,
  styles: `
    svg { width: 100%; max-width: 260px; display: block; margin: 0 auto; }
    .needle { transform-origin: 100px 100px; transition: transform .9s var(--ease-spring); }
    .v { font: 600 22px var(--font-num); fill: var(--ink); }
    .t { font-size: 10px; fill: var(--ink-3); }
  `,
})
export class Gauge {
  readonly value = input(0);
  readonly max = 60;
  readonly bands = [
    { from: 0, to: 15, color: 'var(--good)' },
    { from: 15, to: 30, color: 'var(--warn)' },
    { from: 30, to: 60, color: 'var(--bad)' },
  ];
  private pt(v: number, r: number) {
    const a = Math.PI * (1 - Math.min(Math.max(v, 0), this.max) / this.max);
    return { x: 100 + r * Math.cos(a), y: 100 - r * Math.sin(a) };
  }
  arc(from: number, to: number) {
    const s = this.pt(from, 82);
    const e = this.pt(to, 82);
    return `M ${s.x} ${s.y} A 82 82 0 0 1 ${e.x} ${e.y}`;
  }
  /** Needle drawn pointing at 0 (left); rotate clockwise up to 180deg at the max. */
  readonly angle = computed(() => (Math.min(Math.max(this.value(), 0), this.max) / this.max) * 180);
}

export interface LineSeries { name: string; color: string; dashed?: boolean; points: { date: Date; value: number }[] }

/** Balance over time (_balance_chart). Hover shows the nearest month. */
@Component({
  selector: 'app-line-chart',
  template: `
    <div class="key">
      @for (s of series(); track s.name) {
        <span><i [style.border-color]="s.color" [class.dashed]="s.dashed"></i>{{ s.name }}</span>
      }
    </div>
    <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" role="img" aria-label="Remaining balance over time"
      (mousemove)="hover($event)" (mouseleave)="hoverIdx.set(null)">
      @for (t of yTicks(); track t.v) {
        <line [attr.x1]="L" [attr.x2]="W - R" [attr.y1]="t.y" [attr.y2]="t.y" class="grid" />
        <text [attr.x]="L - 6" [attr.y]="t.y + 3" text-anchor="end" class="tick">{{ t.label }}</text>
      }
      @for (t of xTicks(); track t.x) {
        <text [attr.x]="t.x" [attr.y]="H - 6" text-anchor="middle" class="tick">{{ t.label }}</text>
      }
      @for (p of paths(); track p.name) {
        <path [attr.d]="p.d" fill="none" [attr.stroke]="p.color" stroke-width="2.25" [attr.stroke-dasharray]="p.dashed ? '6 5' : null" />
      }
      @if (tip(); as t) {
        <line [attr.x1]="t.x" [attr.x2]="t.x" [attr.y1]="T" [attr.y2]="H - B" class="cursor" />
        @for (d of t.dots; track d.name) { <circle [attr.cx]="t.x" [attr.cy]="d.y" r="3.5" [attr.fill]="d.color" /> }
      }
    </svg>
    @if (tip(); as t) {
      <div class="tip">{{ t.label }}: @for (d of t.dots; track d.name) {<span><i [style.border-color]="d.color" [class.dashed]="d.dashed"></i>{{ fmt(d.value) }}</span>}</div>
    } @else {
      <div class="tip muted">Hover the chart to see the balance for a month.</div>
    }
  `,
  styles: `
    svg { width: 100%; display: block; }
    .key { display: flex; gap: 16px; flex-wrap: wrap; font-size: 12px; color: var(--ink-2); margin-bottom: 4px; }
    i { display: inline-block; width: 18px; border-top: 2.5px solid; margin-right: 6px; vertical-align: 3px; }
    i.dashed { border-top-style: dashed; }
    .grid { stroke: var(--rule-2); }
    .cursor { stroke: var(--ink-3); stroke-dasharray: 2 3; }
    .tick { font-size: 10px; fill: var(--ink-3); }
    .tip { font-size: 12px; min-height: 18px; display: flex; gap: 12px; flex-wrap: wrap; }
  `,
})
export class LineChart {
  readonly series = input.required<LineSeries[]>();
  readonly W = 640;
  readonly H = 260;
  readonly L = 58;
  readonly R = 12;
  readonly T = 10;
  readonly B = 24;
  readonly hoverIdx = signal<number | null>(null);
  fmt = money0f;

  private readonly domain = computed(() => {
    const pts = this.series().flatMap((s) => s.points);
    const t0 = Math.min(...pts.map((p) => p.date.getTime()));
    const t1 = Math.max(...pts.map((p) => p.date.getTime()));
    const yMax = Math.max(1, ...pts.map((p) => p.value));
    return { t0, t1: t1 > t0 ? t1 : t0 + 1, yMax: niceMax(yMax), longest: Math.max(...this.series().map((s) => s.points.length)) };
  });

  private x = (t: number) => {
    const d = this.domain();
    return this.L + ((t - d.t0) / (d.t1 - d.t0)) * (this.W - this.L - this.R);
  };
  private y = (v: number) => this.T + (1 - v / this.domain().yMax) * (this.H - this.T - this.B);

  readonly paths = computed(() =>
    this.series().map((s) => ({
      ...s,
      d: s.points.map((p, i) => `${i ? 'L' : 'M'}${this.x(p.date.getTime()).toFixed(1)},${this.y(p.value).toFixed(1)}`).join(''),
    })),
  );

  readonly yTicks = computed(() => {
    const m = this.domain().yMax;
    return [0, 0.25, 0.5, 0.75, 1].map((f) => ({ v: f * m, y: this.y(f * m), label: compact(f * m) }));
  });

  readonly xTicks = computed(() => {
    const d = this.domain();
    const y0 = new Date(d.t0).getFullYear();
    const y1 = new Date(d.t1).getFullYear();
    const step = Math.max(1, Math.ceil((y1 - y0) / 6));
    const out: { x: number; label: string }[] = [];
    for (let yr = y0 + 1; yr <= y1; yr += step) out.push({ x: this.x(new Date(yr, 0, 1).getTime()), label: String(yr) });
    return out;
  });

  hover(e: MouseEvent) {
    const svg = e.currentTarget as SVGSVGElement;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * this.W;
    const d = this.domain();
    const f = (px - this.L) / (this.W - this.L - this.R);
    this.hoverIdx.set(f < 0 || f > 1 ? null : Math.round(f * (d.longest - 1)));
  }

  readonly tip = computed(() => {
    const i = this.hoverIdx();
    if (i == null) return null;
    const longest = this.series().reduce((a, s) => (s.points.length > a.points.length ? s : a));
    const p = longest.points[i];
    if (!p) return null;
    const dots = this.series().map((s) => {
      const v = s.points[i]?.value ?? 0; // a series that already paid off sits at $0
      return { name: s.name, color: s.color, dashed: s.dashed, value: v, y: this.y(v) };
    });
    return { x: this.x(p.date.getTime()), label: monthYearShort(p.date), dots };
  });
}

function niceMax(v: number) {
  const pow = 10 ** Math.floor(Math.log10(v));
  const n = v / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}

function compact(v: number) {
  if (v >= 1e6) return `$${+(v / 1e6).toFixed(2)}M`;
  if (v >= 1e3) return `$${+(v / 1e3).toFixed(0)}k`;
  return `$${v.toFixed(0)}`;
}
