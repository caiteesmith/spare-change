import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { REPO_URL } from '../core/links';
import { SupabaseService } from '../core/supabase.service';

const AREAS = ['Budget', 'Overview', 'Net Worth', 'Debt', 'Mortgage Payoff', 'Retirement', 'Something new'];

@Component({
  selector: 'app-request-feature',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page narrow">
      <header class="page-head">
        <div>
          <h1>Request a Feature</h1>
          <p>Missing something that would make your budget easier? Tell me about it.</p>
        </div>
      </header>

      @if (sent()) {
        <section class="card done" animate.enter="done-in">
          <span class="ok" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </span>
          <h2>Thanks, your request is in</h2>
          <p>I read every one. Ideas that come up often move to the front of the list.</p>
          <p class="actions">
            <button class="btn" type="button" (click)="reset()">Send another</button>
            <a class="btn primary" routerLink="/overview">Back to your overview</a>
          </p>
        </section>
      } @else {
        <form class="card" (ngSubmit)="send()" #f="ngForm">
          <div class="areas">
            <p class="legend" id="area-label">Which part is it about?</p>
            <div class="chips" role="radiogroup" aria-labelledby="area-label">
              @for (a of areas; track a) {
                <button type="button" class="chip" role="radio" [attr.aria-checked]="area() === a" [class.on]="area() === a"
                  (click)="area.set(a)">{{ a }}</button>
              }
            </div>
          </div>

          <label class="field">
            What would you like SpareChange to do?
            <input type="text" name="title" [(ngModel)]="title" required minlength="3" maxlength="120"
              placeholder="For example: split a bill between two people" />
          </label>

          <label class="field">
            Tell me more (optional)
            <textarea name="details" [(ngModel)]="details" maxlength="2000" rows="5"
              placeholder="What are you trying to do, and what gets in the way today?"></textarea>
            <span class="hint count">{{ details.length }} / 2000</span>
          </label>

          @if (!sb.user()) {
            <label class="field">
              Your email (optional)
              <input type="email" name="email" [(ngModel)]="email" maxlength="254" email placeholder="you@example.com" />
              <span class="hint">Only if you'd like to hear back when it ships.</span>
            </label>
          } @else {
            <p class="hint small">Sending as {{ sb.user()?.email }}, so I can let you know when it ships.</p>
          }

          <!-- Left empty by people; bots tend to fill it in. -->
          <input class="trap" type="text" name="website" [(ngModel)]="website" tabindex="-1" autocomplete="off" aria-hidden="true" />

          @if (error()) { <p class="err" role="alert">{{ error() }}</p> }

          <div class="foot">
            <button class="btn primary" type="submit" [disabled]="sending() || title.trim().length < 3 || f.invalid">
              {{ sending() ? 'Sending…' : 'Send request' }}
            </button>
            <span class="small muted">Have a GitHub account? You can also <a [href]="repo + '/issues/new'" target="_blank" rel="noopener">open an issue</a>.</span>
          </div>
        </form>
      }
    </div>
  `,
  styles: `
    .narrow { max-width: 680px; }
    form.card { display: grid; gap: 18px; }
    .legend { font-size: 13px; color: var(--ink-2); margin-bottom: 8px; padding: 0; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .chip { font: inherit; display: inline-flex; align-items: center; font-size: 14px; padding: 7px 13px; border-radius: 999px; border: 1px solid var(--line);
      background: var(--panel-2); color: var(--ink); cursor: pointer; transition: background .15s, border-color .15s, color .15s, transform .12s var(--ease-out); }
    .chip:active { transform: scale(.96); }
    .chip:focus-visible { outline: none;  box-shadow: 0 0 0 3px rgba(255, 122, 89, .25); }
    .chip.on { background: #5b2ee0; border-color: #5b2ee0; color: #fff; }
    textarea { font: inherit; color: var(--ink); background: rgba(255, 255, 255, .8); border: 1px solid var(--line); border-radius: 10px;
      padding: 9px 11px; width: 100%; resize: vertical; min-height: 110px; transition: border-color .15s, box-shadow .2s; }
    textarea:focus-visible { outline: none; border-color: #ff7a59; box-shadow: 0 0 0 3px rgba(255, 122, 89, .2); }
    .count { justify-self: end; }
    .trap { position: absolute; left: -9999px; width: 1px; height: 1px; }
    .err { color: var(--bad); margin: 0; font-size: 14px; }
    .foot { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
    .foot a, .hint a { color: var(--link); }
    .done { text-align: center; padding: 36px 24px; }
    .done h2 { margin: 12px 0 6px; }
    .done p { color: var(--ink-2); margin: 0 0 6px; }
    .ok { display: inline-grid; place-items: center; width: 52px; height: 52px; border-radius: 50%; background: color-mix(in srgb, var(--c-income) 14%, #fff); }
    .ok svg { width: 28px; height: 28px; fill: none; stroke: var(--c-income); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round;
      stroke-dasharray: 24; stroke-dashoffset: 24; animation: draw .5s .15s var(--ease-out) forwards; }
    .actions { display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; margin-top: 16px !important; }
    .done-in { animation: done-in .35s var(--ease-out); }
    @keyframes done-in { from { opacity: 0; transform: translateY(6px) scale(.98); } }
    @keyframes draw { to { stroke-dashoffset: 0; } }
    @media (prefers-reduced-motion: reduce) { .done-in { animation: none; } .ok svg { animation: none; stroke-dashoffset: 0; } }
  `,
})
export class RequestFeaturePage {
  readonly sb = inject(SupabaseService);
  readonly repo = REPO_URL;
  readonly areas = AREAS;

  readonly area = signal('Something new');
  title = '';
  details = '';
  email = '';
  website = '';

  readonly sending = signal(false);
  readonly sent = signal(false);
  readonly error = signal('');

  async send() {
    if (this.sending()) return;
    if (this.website) { this.sent.set(true); return; } // quietly drop bot submissions
    this.sending.set(true);
    this.error.set('');
    try {
      await this.sb.sendFeatureRequest({
        area: this.area(),
        title: this.title.trim(),
        details: this.details.trim(),
        email: this.sb.user()?.email ?? (this.email.trim() || null),
      });
      this.sent.set(true);
    } catch {
      this.error.set("Your request didn't send. Check your connection and try again.");
    } finally {
      this.sending.set(false);
    }
  }

  reset() {
    this.title = '';
    this.details = '';
    this.area.set('Something new');
    this.sent.set(false);
  }
}
