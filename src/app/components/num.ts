// A number that counts to its new value and gives a small pulse, so you can see what your edit changed.
import { Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { money, money0f, pct } from '../core/format';

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

@Component({
  selector: 'app-num',
  host: { class: 'num' },
  template: `{{ text() }}`,
  styles: `:host { display: inline-block; transform-origin: left center; }`,
})
export class Num {
  readonly value = input.required<number | null>();
  readonly format = input<'money' | 'money0' | 'pct'>('money0');
  /** Show the absolute value (for "short by" style labels). */
  readonly abs = input(false);

  private readonly shown = signal<number | null>(null);
  private readonly el = inject(ElementRef<HTMLElement>);
  private raf = 0;
  private first = true;

  readonly text = computed(() => {
    const v = this.shown();
    if (v == null) return '—';
    const n = this.abs() ? Math.abs(v) : v;
    const f = this.format();
    return f === 'money' ? money(n) : f === 'pct' ? pct(n) : money0f(n);
  });

  constructor() {
    effect(() => {
      const target = this.value();
      const from = untracked(this.shown);
      cancelAnimationFrame(this.raf);
      if (target == null || from == null || this.first || reduceMotion()) {
        this.first = false;
        this.shown.set(target);
        return;
      }
      if (from === target) return;
      const host = this.el.nativeElement as HTMLElement;
      host.classList.remove('pulse');
      void host.offsetWidth; // restart the pulse
      host.classList.add('pulse');
      const t0 = performance.now();
      const dur = 550;
      const step = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - t0) / dur));
        const e = 1 - (1 - p) ** 3;
        this.shown.set(p === 1 ? target : from + (target - from) * e);
        if (p < 1) this.raf = requestAnimationFrame(step);
      };
      this.raf = requestAnimationFrame(step);
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.raf));
  }
}
