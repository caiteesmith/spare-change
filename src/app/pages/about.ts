import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { REPO_URL } from '../core/links';

@Component({
  selector: 'app-about',
  imports: [RouterLink],
  template: `
    <div class="page about">
      <header class="page-head">
        <h1>About SpareChange</h1>
        <p>A friendly budget for everyday life, so you always know what you have left.</p>
      </header>

      <div class="card">
        <h2>Why I built this</h2>
        <p>In early 2025, I built a simple Excel spreadsheet because I was tired of feeling vague about my money. I wanted one clear place to see:</p>
        <ul class="plain">
          <li>What I earned</li>
          <li>What I spent</li>
          <li>What I owed</li>
          <li>Where I could cut expenses</li>
          <li>And what was actually left</li>
        </ul>
        <p>Using that spreadsheet, I paid off about $20,000 of debt by mid-2025, including 3 credit cards, a consolidation loan, an auto loan, a student loan, and my financed iPhone.</p>
        <p>That clarity helped me finally qualify for a solid mortgage and buy my home in August 2025.</p>
        <p>SpareChange is that spreadsheet, rebuilt as a cleaner, friendlier tool so you don't have to DIY it from scratch.</p>
      </div>

      <div class="card">
        <h2>What this tool helps you understand</h2>
        <dl>
          <dt>Your full monthly picture</dt>
          <dd>See all your income, fixed bills, essentials, non-essentials, saving, investing, and consumer debt in one place.</dd>
          <dt>Your real breathing room</dt>
          <dd>Clear calculations for what's safe to spend, per month, week, and day, after your actual obligations.</dd>
          <dt>Your debt trajectory</dt>
          <dd>Honest payoff timelines, estimated interest, and alerts if any payment doesn't even cover interest.</dd>
          <dt>Your emergency minimum</dt>
          <dd>A grounded number showing what you truly need each month if your income stopped.</dd>
          <dt>Your mortgage payoff path</dt>
          <dd>The <a routerLink="/mortgage">Mortgage Payoff</a> calculator breaks down your amortization, total interest, and how extra payments change your payoff date.</dd>
          <dt>Your retirement outlook</dt>
          <dd>The <a routerLink="/retirement">Retirement</a> calculator shows what your saving adds up to, how long it lasts, and how much more it would take to keep your current income.</dd>
        </dl>
        <p>Together, these give you the same clarity that helped me pay down debt, feel in control, and eventually buy a home.</p>
      </div>

      <div class="card">
        <h2>Who this is for</h2>
        <p>This is for you if you've ever thought:</p>
        <ul class="quotes">
          <li>“I make okay money... so why does it never feel like enough?”</li>
          <li>“I'm paying my cards, but I don't know when this will realistically end.”</li>
          <li>“I just want to know if I'm okay (or not) without being judged.”</li>
          <li>“Will I ever actually get out of debt?”</li>
          <li>“I wish understanding my mortgage wasn't so confusing.”</li>
        </ul>
        <p>It's not a bank-connected app, not a strict budget, and not about perfection. It's about clarity, confidence, and knowing the real numbers behind your choices.</p>
      </div>

      <div class="card">
        <h2>Your data</h2>
        <p>Your numbers save automatically, never touch your bank, and aren't shared with anyone. <a routerLink="/your-data">See exactly what's saved and how to clear it</a>.</p>
      </div>

      <div class="card">
        <h2>Help shape it</h2>
        <p>SpareChange grows from what people actually need. If something would make your budget easier, <a routerLink="/request-a-feature">request a feature</a>.</p>
      </div>

      <p class="sig">Built by someone who has lived through these same money stresses and wants to make the path feel a little easier for anyone navigating them now.</p>
      <p class="cta"><a class="btn primary" routerLink="/budget">Start your budget</a> <a class="btn" [href]="repo" target="_blank" rel="noopener">View on GitHub</a></p>
    </div>
  `,
  styles: `
    .about { max-width: 760px; }
    .card { margin-bottom: 16px; scroll-margin-top: 90px; }
    h2 { margin-bottom: 10px; }
    dl { margin: 0 0 12px; }
    dt { font-weight: 600; margin-top: 10px; }
    dd { margin: 2px 0 0; color: var(--ink-2); }
    ul.plain { margin-bottom: 12px; }
    .quotes { list-style: none; padding: 0; margin: 0 0 12px; }
    .quotes li { font-family: var(--font-display); font-style: italic; font-size: 16px; padding: 6px 0 6px 14px; border-left: 3px solid var(--accent); margin: 6px 0; }
    .sig { text-align: center; color: var(--on-bg-2); font-size: 14px; margin: 24px 0 14px; }
    .cta { display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
    .cta .btn { text-decoration: none; display: inline-block; }
  `,
})
export class AboutPage {
  readonly repo = REPO_URL;
}
