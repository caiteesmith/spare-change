// A quick burst of coins from the middle of whatever it sits in. Fire it by bumping `trigger`.
import { Component, effect, input, signal, untracked } from '@angular/core';

interface Coin { id: number; x: number; y: number; r: number; d: number; s: number }

@Component({
  selector: 'app-coin-burst',
  host: { 'aria-hidden': 'true' },
  template: `
    @for (c of coins(); track c.id) {
      <span class="c" [style.--x]="c.x + 'px'" [style.--y]="c.y + 'px'" [style.--r]="c.r + 'deg'" [style.--s]="c.s"
        [style.animation-delay.ms]="c.d">¢</span>
    }
  `,
  styles: `
    :host { position: absolute; inset: 0; pointer-events: none; overflow: visible; display: grid; place-items: center; z-index: 5; }
    .c {
      grid-area: 1 / 1; width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center;
      font: 700 11px var(--font-num); color: #8a5200; opacity: 0;
      background: radial-gradient(circle at 35% 30%, #fff3c4, #ffc94d 45%, #f0a020);
      box-shadow: inset 0 0 0 1.5px rgba(160, 90, 0, .45);
      animation: burst .9s cubic-bezier(.15, .7, .3, 1) forwards;
    }
    @keyframes burst {
      0% { opacity: 0; transform: translate(0, 0) scale(.3) rotate(0deg); }
      15% { opacity: 1; }
      70% { opacity: 1; }
      100% { opacity: 0; transform: translate(var(--x), var(--y)) scale(var(--s)) rotate(var(--r)); }
    }
  `,
})
export class CoinBurst {
  /** Any change to this number fires a burst. */
  readonly trigger = input(0);
  readonly count = input(14);
  readonly coins = signal<Coin[]>([]);
  private id = 0;
  private first = true;

  constructor() {
    effect(() => {
      this.trigger();
      if (this.first) {
        this.first = false;
        return;
      }
      if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const n = untracked(this.count);
      const coins: Coin[] = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
        const dist = 50 + Math.random() * 60;
        return { id: ++this.id, x: Math.cos(a) * dist, y: Math.sin(a) * dist - 20, r: Math.random() * 540 - 270, d: Math.random() * 90, s: 0.8 + Math.random() * 0.5 };
      });
      this.coins.set(coins);
      setTimeout(() => this.coins.set([]), 1200);
    });
  }
}
