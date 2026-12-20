import { Component, computed, input, signal } from '@angular/core';
import { money0f } from '../core/format';
import { YearPoint } from '../core/retirement';

/** Savings by age: the filled area is the balance, the dashed line is what you put in. */
@Component({
  selector: 'app-retire-chart',
  template: `
    <div class="key">
      <span><i class="area"></i>Savings (today's dollars)</span>
      <span><i class="dash"></i>What you put in</span>
    </div>
    <svg [attr.viewBox]="'0 0 ' + W + ' ' + H" role="img" [attr.aria-label]="summary()"
      (mousemove)="hover($event)" (mouseleave)="hoverAge.set(null)">
      <defs>
        <linearGradient id="rc-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#8b5cf6" stop-opacity=".45" />
          <stop offset="100%" stop-color="#8b5cf6" stop-opacity=".04" />
        </linearGradient>
      </defs>
      @for (t of yTicks(); track t.v) {
        <line [attr.x1]="L" [attr.x2]="W - R" [attr.y1]="t.y" [attr.y2]="t.y" class="grid" />
        <text [attr.x]="L - 6" [attr.y]="t.y + 3" text-anchor="end" class="tick">{{ t.label }}</text>
      }
      @for (t of xTicks(); track t.age) {
        <text [attr.x]="t.x" [attr.y]="H - 6" text-anchor="middle" class="tick">{{ t.age }}</text>
      }
      <path [attr.d]="area()" fill="url(#rc-fill)" />
      <path [attr.d]="line()" fill="none" stroke="#6d3df0" stroke-width="2.25" stroke-linejoin="round" />
      <path [attr.d]="putIn()" fill="none" stroke="var(--ink-3)" stroke-width="1.5" stroke-dasharray="5 4" />
      @for (m of markers(); track m.label) {
        <line [attr.x1]="m.x" [attr.x2]="m.x" [attr.y1]="T" [attr.y2]="H - B" class="marker" />
        <text [attr.x]="m.x + 4" [attr.y]="T + 10 + m.row * 13" class="mlabel">{{ m.label }}</text>
      }
      @if (tip(); as t) {
        <line [attr.x1]="t.x" [attr.x2]="t.x" [attr.y1]="T" [attr.y2]="H - B" class="cursor" />
        <circle [attr.cx]="t.x" [attr.cy]="t.y" r="4" fill="#6d3df0" stroke="#fff" stroke-width="1.5" />
      }
    </svg>
    <div class="tip" [class.muted]="!tip()">
      @if (tip(); as t) { Age {{ t.age }}: <b>{{ fmt(t.balance) }}</b> } @else { Hover the chart to see your savings at each age. }
    </div>
  `,
  styles: `
    svg { width: 100%; display: block; }
    .key { display: flex; gap: 16px; flex-wrap: wrap; font-size: 12px; color: var(--ink-2); margin-bottom: 4px; }
    i { display: inline-block; width: 18px; vertical-align: 2px; margin-right: 6px; }
    i.area { height: 10px; border-radius: 3px; background: linear-gradient(#8b5cf6aa, #8b5cf622); border-top: 2px solid #6d3df0; }
    i.dash { border-top: 2px dashed var(--ink-3); }
    .grid { stroke: var(--rule-2); }
    .tick { font-size: 10px; fill: var(--ink-3); }
    .marker { stroke: var(--ink-3); stroke-dasharray: 2 3; }
    .mlabel { font-size: 10px; fill: var(--ink-2); font-weight: 600; }
    .cursor { stroke: var(--ink-3); stroke-dasharray: 2 3; }
    .tip { font-size: 12px; min-height: 18px; }
    .tip.muted { color: var(--ink-3); }
  `,
})
export class RetireChart {
  readonly path = input.required<YearPoint[]>();
  readonly retireAge = input.required<number>();
  readonly ssAge = input<number | null>(null);
  readonly W = 640;
  readonly H = 260;
  readonly L = 58;
  readonly R = 12;
  readonly T = 10;
  readonly B = 24;
  readonly hoverAge = signal<number | null>(null);
  fmt = money0f;

  private readonly dom = computed(() => {
    const p = this.path();
    const a0 = p[0]?.age ?? 0;
    const a1 = p[p.length - 1]?.age ?? a0 + 1;
    const yMax = niceMax(Math.max(1, ...p.map((d) => Math.max(d.balance, d.contributed))));
    return { a0, a1: a1 > a0 ? a1 : a0 + 1, yMax };
  });
  private x = (age: number) => this.L + ((age - this.dom().a0) / (this.dom().a1 - this.dom().a0)) * (this.W - this.L - this.R);
  private y = (v: number) => this.T + (1 - v / this.dom().yMax) * (this.H - this.T - this.B);

  readonly line = computed(() => this.path().map((p, i) => `${i ? 'L' : 'M'}${this.x(p.age).toFixed(1)},${this.y(p.balance).toFixed(1)}`).join(''));
  readonly area = computed(() => {
    const p = this.path();
    if (!p.length) return '';
    return `${this.line()}L${this.x(p[p.length - 1].age).toFixed(1)},${this.y(0)}L${this.x(p[0].age).toFixed(1)},${this.y(0)}Z`;
  });
  /** Only while working: after retirement nothing more goes in. */
  readonly putIn = computed(() =>
    this.path()
      .filter((p) => p.age <= this.retireAge())
      .map((p, i) => `${i ? 'L' : 'M'}${this.x(p.age).toFixed(1)},${this.y(p.contributed).toFixed(1)}`)
      .join(''),
  );

  readonly markers = computed(() => {
    const out = [{ x: this.x(this.retireAge()), label: 'Retire', row: 0 }];
    const ss = this.ssAge();
    if (ss != null && ss !== this.retireAge() && ss > this.dom().a0 && ss < this.dom().a1) out.push({ x: this.x(ss), label: 'Social Security', row: 1 });
    return out;
  });

  readonly yTicks = computed(() => {
    const m = this.dom().yMax;
    return [0, 0.25, 0.5, 0.75, 1].map((f) => ({ v: f * m, y: this.y(f * m), label: compact(f * m) }));
  });

  readonly xTicks = computed(() => {
    const { a0, a1 } = this.dom();
    const step = Math.max(1, Math.ceil((a1 - a0) / 8 / 5) * 5);
    const out: { age: number; x: number }[] = [];
    for (let a = Math.ceil(a0 / step) * step; a <= a1; a += step) out.push({ age: a, x: this.x(a) });
    return out;
  });

  readonly summary = computed(() => {
    const p = this.path();
    const at = p.find((d) => d.age === this.retireAge());
    return `Savings by age. About ${money0f(at?.balance ?? 0)} at retirement, in today's dollars.`;
  });

  hover(e: MouseEvent) {
    const svg = e.currentTarget as SVGSVGElement;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * this.W;
    const f = (px - this.L) / (this.W - this.L - this.R);
    const { a0, a1 } = this.dom();
    this.hoverAge.set(f < 0 || f > 1 ? null : Math.round(a0 + f * (a1 - a0)));
  }

  readonly tip = computed(() => {
    const a = this.hoverAge();
    if (a == null) return null;
    const p = this.path().find((d) => d.age === a);
    return p ? { age: a, balance: p.balance, x: this.x(a), y: this.y(p.balance) } : null;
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
