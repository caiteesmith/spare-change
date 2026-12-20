// The change jar: a month of income as a jar, filled from the bottom with where the money goes.
// Whatever is left floats on top as gold coins: your spare change.
import { Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { money, money0f } from '../core/format';
import { Num } from './num';

export interface JarLayer { label: string; value: number; color: string }

interface Band { label: string; color: string; y: number; h: number; coins?: boolean }

// Jar interior in SVG units.
const TOP = 70;
const BOTTOM = 238;
const INNER = BOTTOM - TOP;

@Component({
  selector: 'app-change-jar',
  imports: [Num],
  template: `
    <div class="jar-wrap">
      <svg viewBox="0 0 220 260" role="img" [attr.aria-label]="aria()">
        <defs>
          <clipPath [attr.id]="id + 'clip'"><rect x="32" y="60" width="156" height="180" rx="24" /></clipPath>
          <pattern [attr.id]="id + 'coins'" width="26" height="16" patternUnits="userSpaceOnUse">
            <rect width="26" height="16" fill="var(--accent)" />
            <ellipse cx="7" cy="5" rx="7.5" ry="3.6" class="coin" />
            <ellipse cx="20" cy="13" rx="7.5" ry="3.6" class="coin" />
            <ellipse cx="-6" cy="13" rx="7.5" ry="3.6" class="coin" />
          </pattern>
        </defs>

        <!-- glass -->
        <rect x="28" y="56" width="164" height="188" rx="28" class="glass" [class.over]="over()" />
        <rect x="62" y="40" width="96" height="22" rx="6" class="glass neck" [class.over]="over()" />

        <!-- contents -->
        <g [attr.clip-path]="'url(#' + id + 'clip)'">
          @for (b of bands(); track b.label) {
            <rect x="20" [attr.y]="b.y" width="180" [attr.height]="b.h + 1" [attr.fill]="b.coins ? 'url(#' + id + 'coins)' : b.color">
              <title>{{ b.label }}</title>
            </rect>
          }
          @if (surface(); as s) {
            <g [attr.transform]="'translate(0 ' + s.y + ')'">
              <path class="wave" [attr.fill]="s.coins ? 'var(--accent)' : s.color"
                d="M-60 0 q10 -5 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V6 H-60 Z" />
            </g>
          }
        </g>

        <!-- falling coins -->
        @for (d of drops(); track d.key) {
          <g class="drop" [style.--land]="landY() - 20 + 'px'" [style.animation-delay.ms]="d.delay">
            <ellipse [attr.cx]="d.x" cy="20" rx="9" ry="9" class="coin-face" />
            <text [attr.x]="d.x" y="24" text-anchor="middle" class="cent">¢</text>
          </g>
        }

        <!-- lid, tipped open -->
        <g class="lid" [class.hop]="hop()">
          <rect x="66" y="22" width="96" height="16" rx="5" />
          <rect x="66" y="30" width="96" height="3" class="lid-band" />
        </g>

        <!-- shine -->
        <rect x="44" y="78" width="10" height="120" rx="5" class="shine" />
        <rect x="44" y="206" width="10" height="16" rx="5" class="shine" />

        @if (over()) {
          <path class="spill" d="M176 66 q16 6 14 34 q-2 14 -6 26 q-4 -12 -6 -24 q-3 -22 -2 -36 Z" />
          <circle class="drip" cx="184" cy="134" r="4" />
        }
        @if (empty()) {
          <text x="110" y="160" text-anchor="middle" class="hint">Add income</text>
          <text x="110" y="176" text-anchor="middle" class="hint">to fill your jar</text>
        }
      </svg>

      <div class="side">
        @if (over()) {
          <p class="eyebrow over-t">Over budget</p>
          <p class="big neg"><app-num [value]="remaining()" format="money" [abs]="true" /></p>
          <p class="small muted">more going out than coming in this month</p>
        } @else if (!empty()) {
          <p class="eyebrow">Spare change</p>
          <p class="big"><app-num [value]="remaining()" format="money" /></p>
          <p class="small muted">about <b>{{ money0f(remaining() / 30.4) }}</b> a day, <b>{{ money0f(remaining() / 4.33) }}</b> a week</p>
        }
        @if (!empty()) {
        <ul>
          @for (l of legend(); track l.label) {
            <li [class.dim]="l.value <= 0">
              <i [style.background]="l.color" [class.coins]="l.coins"></i>
              <span>{{ l.label }}</span><b>{{ money0f(l.value) }}</b>
            </li>
          }
        </ul>
        }
        @if (income() > 0) { <p class="small muted of">of {{ money0f(income()) }} coming in</p> }
      </div>
    </div>
  `,
  styles: `
    .jar-wrap { display: grid; grid-template-columns: minmax(130px, 190px) 1fr; gap: 18px; align-items: center; }
    svg { width: 100%; display: block; overflow: visible; }
    .glass { fill: rgba(255, 255, 255, .55); stroke: rgba(70, 30, 110, .28); stroke-width: 2.5; }
    .glass.over { stroke: var(--bad); }
    .neck { fill: rgba(255, 255, 255, .55); }
    .coin { fill: var(--accent-2); stroke: #c98a00; stroke-width: 1.2; }
    .coin-face { fill: var(--accent-2); stroke: #c98a00; stroke-width: 2; }
    .cent { font: 700 12px var(--font-num); fill: #8a5a00; }
    .lid rect:first-child { fill: var(--gold); }
    .lid-band { fill: rgba(255,255,255,.25); }
    .lid { transform-box: fill-box; transform-origin: 100% 100%; transform: rotate(-14deg); }
    .lid.hop { animation: hop .5s ease-out; }
    .shine { fill: #fff; opacity: .45; }
    .wave { animation: slosh 2.6s linear infinite; }
    .drop { opacity: 0; animation: fall .9s cubic-bezier(.5, 0, .75, 0) forwards; }
    .spill { fill: var(--bad); opacity: .85; }
    .drip { fill: var(--bad); animation: drip 1.8s ease-in infinite; }
    .hint { font-size: 12px; fill: var(--ink-3); }
    @keyframes slosh { from { transform: translateX(0); } to { transform: translateX(40px); } }
    @keyframes fall {
      0% { opacity: 0; transform: translateY(-30px); }
      15% { opacity: 1; }
      85% { opacity: 1; }
      100% { opacity: 0; transform: translateY(var(--land)); }
    }
    @keyframes hop { 0%, 100% { transform: rotate(-14deg); } 40% { transform: rotate(-24deg) translateY(-6px); } }
    @keyframes drip { 0% { transform: translateY(0); opacity: 1; } 80% { opacity: 1; } 100% { transform: translateY(60px); opacity: 0; } }

    .side { min-width: 0; }
    .side .eyebrow { margin-bottom: 2px; }
    .over-t { color: var(--bad); }
    .big { background: var(--grad); -webkit-background-clip: text; background-clip: text; color: transparent; width: fit-content; font-size: 40px; font-weight: 600; letter-spacing: -0.04em; margin: 0; line-height: 1.15; }
    .big.neg { color: var(--bad); }
    ul { list-style: none; margin: 12px 0 0; padding: 0; font-size: 13px; }
    li { display: flex; align-items: center; gap: 8px; padding: 3px 0; }
    li span { flex: 1; color: var(--ink-2); }
    li.dim { opacity: .45; }
    li i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
    li i.coins { border-radius: 50%; }
    .of { margin: 8px 0 0; }
    @media (max-width: 420px) { .jar-wrap { grid-template-columns: 1fr; } svg { max-width: 190px; margin: 0 auto; } }
  `,
})
export class ChangeJar {
  readonly income = input.required<number>();
  readonly layers = input.required<JarLayer[]>();

  readonly id = `jar${Math.random().toString(36).slice(2, 8)}`;
  money = money;
  money0f = money0f;

  readonly outflow = computed(() => this.layers().reduce((t, l) => t + Math.max(0, l.value), 0));
  readonly remaining = computed(() => this.income() - this.outflow());
  readonly over = computed(() => this.remaining() < 0);
  readonly empty = computed(() => this.income() <= 0 && this.outflow() <= 0);

  /** Target share of the jar for each band, bottom to top; the last one is the coins. */
  private readonly targets = computed(() => {
    const full = Math.max(this.income(), this.outflow());
    if (full <= 0) return [...this.layers().map(() => 0), 0];
    return [...this.layers().map((l) => Math.max(0, l.value) / full), Math.max(0, this.remaining()) / full];
  });

  /** What's on screen: eased toward targets so the jar fills and drains smoothly. */
  private readonly shown = signal<number[]>([]);

  readonly bands = computed<Band[]>(() => {
    const shown = this.shown();
    const layers = this.layers();
    let y = BOTTOM;
    const out: Band[] = [];
    shown.forEach((f, i) => {
      const h = f * INNER;
      y -= h;
      const isCoins = i === layers.length;
      if (h > 0.2) out.push({ label: isCoins ? 'Spare change' : layers[i].label, color: isCoins ? 'var(--accent)' : layers[i].color, y, h, coins: isCoins });
    });
    return out;
  });

  readonly surface = computed(() => {
    const b = this.bands();
    const top = b[b.length - 1];
    return top ? { y: top.y - 4, color: top.color, coins: top.coins } : null;
  });

  readonly landY = computed(() => this.surface()?.y ?? BOTTOM - 6);

  readonly legend = computed(() => [
    ...this.layers().map((l) => ({ ...l, coins: false })),
    { label: 'Spare change', value: Math.max(0, this.remaining()), color: 'var(--accent-2)', coins: true },
  ]);

  readonly aria = computed(() =>
    this.over()
      ? `Change jar overflowing: ${money0f(-this.remaining())} over budget`
      : `Change jar: ${money0f(this.remaining())} spare change of ${money0f(this.income())} income`,
  );

  readonly drops = signal<{ key: number; x: number; delay: number }[]>([]);
  readonly hop = signal(false);
  private dropKey = 0;
  private lastRemaining: number | null = null;
  private raf = 0;
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    effect(() => {
      const target = this.targets();
      const from = untracked(this.shown);
      const start = target.map((_, i) => from[i] ?? 0);
      cancelAnimationFrame(this.raf);
      if (reduce) {
        this.shown.set(target);
        return;
      }
      const t0 = performance.now();
      const step = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - t0) / 900));
        const e = 1 - (1 - p) ** 3;
        this.shown.set(target.map((t, i) => start[i] + (t - start[i]) * e));
        if (p < 1) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    });

    // Drop a few coins in whenever spare change goes up.
    effect(() => {
      const r = Math.max(0, this.remaining());
      const prev = this.lastRemaining;
      this.lastRemaining = r;
      if (reduce || r <= 0 || (prev != null && r <= prev)) return;
      const n = prev == null ? 4 : Math.min(4, 1 + Math.floor((r - prev) / 250));
      untracked(() => {
        this.drops.set(
          Array.from({ length: n }, (_, i) => ({ key: ++this.dropKey, x: 92 + ((i * 17) % 40), delay: 250 + i * 160 })),
        );
        this.hop.set(false);
        this.timers.push(setTimeout(() => this.hop.set(true), 40));
      });
      this.timers.push(setTimeout(() => this.drops.set([]), 1500 + n * 160));
    });

    inject(DestroyRef).onDestroy(() => {
      cancelAnimationFrame(this.raf);
      this.timers.forEach(clearTimeout);
    });
  }
}
