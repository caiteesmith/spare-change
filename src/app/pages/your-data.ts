import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { REPO_URL } from '../core/links';
import { SupabaseService } from '../core/supabase.service';

@Component({
  selector: 'app-your-data',
  imports: [RouterLink],
  template: `
    <div class="page narrow">
      <header class="page-head">
        <div>
          <h1>Your Data</h1>
          <p>What SpareChange keeps, where it lives, and how to clear it.</p>
        </div>
      </header>

      <section class="card">
        <h2>Where your numbers are saved</h2>
        <div class="where">
          <div class="spot" [class.on]="!sb.user()">
            <h3>Without an account</h3>
            <p>Everything you enter saves automatically in this browser. It stays on this device only, and nothing is sent anywhere.</p>
          </div>
          <div class="spot" [class.on]="!!sb.user()">
            <h3>With an account</h3>
            <p>Your numbers save to your account a moment after you stop typing, so they're there on any device you log in from.
              Anything you entered before signing up moves into your new account.</p>
          </div>
        </div>
        <p class="small muted now">
          @if (sb.user(); as u) { You're logged in as {{ u.email }}, so your numbers save to your account. }
          @else { You're not logged in, so your numbers are saved in this browser. }
        </p>
      </section>

      <section class="card">
        <h2>What's saved</h2>
        <ul class="plain">
          <li>The numbers and labels you type into Budget, Net Worth, Debt, Mortgage Payoff and Retirement, plus any notes.</li>
          <li>When you last saved, so the overview can show it.</li>
          <li>Your first name, if you add one, so SpareChange can greet you.</li>
          <li>Feature requests you send, with the email you choose to include. Only I can read them.</li>
          <li>Your email address and password, if you create an account. Passwords are handled by Supabase, our sign-in provider, and are never stored in readable form.</li>
        </ul>
      </section>

      <section class="card">
        <h2>What SpareChange never does</h2>
        <ul class="plain">
          <li>It never connects to your bank or pulls transactions. Everything is entered by you.</li>
          <li>It doesn't sell or share your numbers, and there are no ads.</li>
          <li>Other people can't see your numbers. Each saved budget is locked to the account that created it.</li>
        </ul>
      </section>

      <section class="card">
        <h2>Clearing your data</h2>
        <ul class="plain">
          <li><b>Start over:</b> use <a routerLink="/budget" fragment="start-over">Clear all numbers</a> at the bottom of the Budget page. If you're logged in, this clears what's saved in your account too.</li>
          <li><b>This browser:</b> logging out removes the copy kept on this device.</li>
          <li><b>Delete your account:</b> there's no button for this yet. Open a request on <a [href]="repo + '/issues'" target="_blank" rel="noopener">GitHub</a> and it will be removed by hand.</li>
        </ul>
      </section>

      <p class="foot small">SpareChange is open source. You can read exactly how it handles your data in the <a [href]="repo" target="_blank" rel="noopener">code on GitHub</a>.</p>
    </div>
  `,
  styles: `
    .narrow { max-width: 760px; }
    .card { margin-bottom: 16px; }
    h2 { margin-bottom: 12px; }
    ul.plain li { margin: 6px 0; }
    .where { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .spot { border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; transition: border-color .2s, background .2s; }
    .spot h3 { margin-bottom: 6px; }
    .spot p { margin: 0; font-size: 14px; color: var(--ink-2); }
    .spot.on { border-color: color-mix(in srgb, var(--c-income) 45%, #fff); background: color-mix(in srgb, var(--c-income) 6%, #fff); }
    .now { margin: 12px 0 0; }
    .foot { color: var(--on-bg-2); text-align: center; margin-top: 24px; }
    .foot a { color: #fff; }
    a { color: var(--link); }
    @media (max-width: 600px) { .where { grid-template-columns: 1fr; } }
  `,
})
export class YourDataPage {
  readonly sb = inject(SupabaseService);
  readonly repo = REPO_URL;
}
