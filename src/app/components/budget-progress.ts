import { Component, inject } from '@angular/core';
import { CoachService } from '../core/coach.service';
import { CoinBurst } from './coin-burst';

@Component({
  selector: 'app-budget-progress',
  imports: [CoinBurst],
  template: `
    <div class="card prog" [class.complete]="coach.complete()">
      <app-coin-burst [trigger]="coach.completeBurst()" [count]="22" />
      <div class="top">
        <h3>{{ coach.complete() ? 'Your budget is complete' : 'Building your budget' }}</h3>
        <span class="count">{{ coach.doneCount() }} of {{ coach.steps().length }}</span>
      </div>
      <div class="track" role="progressbar" aria-label="Budget progress" [attr.aria-valuenow]="coach.doneCount()" aria-valuemin="0" [attr.aria-valuemax]="coach.steps().length">
        <span class="fill" [style.width.%]="(coach.doneCount() / coach.steps().length) * 100"></span>
      </div>
      <ol>
        @for (s of coach.steps(); track s.key) {
          <li>
            <a [href]="'budget#' + s.anchor" (click)="jump($event, s.anchor)" [class.done]="s.done" [class.pop]="coach.justDone() === s.key" [style.--c]="s.color">
              <span class="tick" aria-hidden="true">
                @if (s.done) { <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg> }
              </span>
              {{ s.label }}
            </a>
          </li>
        }
      </ol>
    </div>
  `,
  styles: `
    :host { display: block; }
    .prog { overflow: visible; }
    .top { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
    .count { font-size: 13px; color: var(--ink-2); font-weight: 500; }
    .track { height: 8px; border-radius: 99px; background: var(--line); margin: 12px 0 14px; overflow: hidden; }
    .fill { display: block; height: 100%; border-radius: 99px; background: var(--grad); transition: width .7s var(--ease-spring); }
    ol { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
    a { display: inline-flex; align-items: center; gap: 7px; padding: 5px 11px 5px 6px; border-radius: 999px; font-size: 13px; font-weight: 500;
        color: var(--ink-2); text-decoration: none; background: var(--panel-2); border: 1px solid var(--line); transition: background .25s, color .25s, border-color .25s; }
    a:hover { border-color: rgba(70, 30, 110, .25); color: var(--ink); }
    .tick { width: 18px; height: 18px; border-radius: 50%; border: 1.5px dashed var(--c, var(--ink-3)); display: grid; place-items: center; transition: background .25s, border-color .25s; }
    .tick svg { width: 12px; height: 12px; fill: none; stroke: #fff; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 14; stroke-dashoffset: 14; animation: draw .35s .05s var(--ease-out) forwards; }
    a.done { color: var(--ink); background: #fff; }
    a.done .tick { border: 0; background: var(--c); }
    a.done { border-color: color-mix(in srgb, var(--c) 35%, #fff); }
    a.pop { animation: pop .5s var(--ease-spring); }
    @keyframes draw { to { stroke-dashoffset: 0; } }
    @keyframes pop { 40% { transform: scale(1.12); } }
    .complete .count { color: var(--good); font-weight: 600; }
  `,
})
export class BudgetProgress {
  readonly coach = inject(CoachService);

  jump(e: Event, anchor: string) {
    e.preventDefault();
    document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
