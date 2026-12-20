import { Component, ElementRef, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AccountPanel } from './components/account-panel';
import { MortgageStore } from './core/mortgage-store.service';
import { PfStore } from './core/pf-store.service';
import { SupabaseService } from './core/supabase.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AccountPanel],
  host: { '(document:click)': 'outside($event)', '(document:keydown.escape)': 'acctOpen.set(false)' },
  template: `
    <header class="bar">
      <a class="brand" routerLink="/">
        <span class="coin" aria-hidden="true">¢</span>
        <span>Spare Change</span>
      </a>

      <nav aria-label="Pages">
        <a routerLink="/overview" routerLinkActive="on">Overview</a>
        <a routerLink="/budget" routerLinkActive="on">Budget</a>
        <a routerLink="/net-worth" routerLinkActive="on">Net worth</a>
        <a routerLink="/debt" routerLinkActive="on">Debt</a>
        <a routerLink="/mortgage" routerLinkActive="on">Mortgage</a>
      </nav>

      <div class="right">
        @if (sb.user()) {
          <span class="status small" role="status">
            @switch (status()) {
              @case ('saving') { Saving… }
              @case ('error') { <span class="error">Save failed</span> }
              @case ('dirty') { Unsaved changes }
              @default { All changes saved }
            }
          </span>
          <button class="btn primary" (click)="saveAll()" [disabled]="status() === 'saving' || status() === 'saved'">Save</button>
        }
        <div class="acct">
          <button class="btn" (click)="acctOpen.set(!acctOpen())" [attr.aria-expanded]="acctOpen()">
            {{ sb.user() ? 'Account' : 'Log in' }}
          </button>
          @if (acctOpen()) {
            <div class="pop" role="dialog" aria-label="Account"><app-account-panel /></div>
          }
        </div>
      </div>
    </header>

    <main><router-outlet /></main>

    <footer>
      <p>
        Your numbers stay in this browser until you log in and press Save. Nothing here connects to a bank.
        <a routerLink="/about">About Spare Change</a>
      </p>
    </footer>
  `,
  styles: `
    .bar {
      position: sticky; top: 0; z-index: 20;
      display: flex; align-items: center; gap: 14px 28px; flex-wrap: wrap;
      padding: 12px clamp(16px, 3.5vw, 44px);
      background: rgba(7, 19, 15, .78); backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--line);
    }
    .brand { display: flex; align-items: center; gap: 9px; text-decoration: none; color: var(--ink); font-size: 17px; font-weight: 600; letter-spacing: -0.02em; }
    .coin {
      width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center;
      font: 700 16px var(--font-num); color: var(--gold-ink); background: var(--gold);
    }
    nav { display: flex; gap: 2px; flex-wrap: wrap; }
    nav { gap: 4px; }
    nav a { white-space: nowrap; color: var(--ink-2); text-decoration: none; padding: 6px 12px; font-size: 14px; font-weight: 500; border-radius: 8px; }
    nav a:hover { color: var(--ink); background: var(--line-2); }
    nav a.on { color: var(--ink); background: var(--panel-2); box-shadow: inset 0 0 0 1px var(--line); }
    .right { margin-left: auto; display: flex; align-items: center; gap: 12px; }
    .status { color: var(--ink-3); }
    .acct { position: relative; }
    .pop {
      position: absolute; right: 0; top: calc(100% + 8px); width: 300px; padding: 16px;
      background: var(--panel); border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 24px 60px -12px rgba(0,0,0,.7);
    }
    main { padding: 32px clamp(16px, 3.5vw, 44px) 40px; min-height: calc(100vh - 140px); }
    footer { padding: 18px clamp(16px, 3.5vw, 44px) 28px; color: var(--ink-3); font-size: 13px; }
    footer p { max-width: 1240px; margin: 0 auto; }
    footer a { margin-left: 6px; }

    @media (max-width: 860px) {
      .bar { gap: 10px 16px; }
      nav { order: 3; width: 100%; overflow-x: auto; flex-wrap: nowrap; margin: 0 -12px; }
      .status { display: none; }
    }
  `,
})
export class App {
  readonly sb = inject(SupabaseService);
  private readonly pf = inject(PfStore);
  private readonly mtg = inject(MortgageStore);
  private readonly host = inject(ElementRef);
  readonly acctOpen = signal(false);

  readonly status = computed(() => {
    const a = this.pf.saveStatus().kind;
    const b = this.mtg.saveStatus().kind;
    if (a === 'saving' || b === 'saving') return 'saving';
    if (this.pf.dirty() || this.mtg.dirty()) return a === 'error' || b === 'error' ? 'error' : 'dirty';
    return 'saved';
  });

  async saveAll() {
    const jobs: Promise<void>[] = [];
    if (this.pf.dirty()) jobs.push(this.pf.save());
    if (this.mtg.dirty()) jobs.push(this.mtg.save());
    await Promise.all(jobs);
  }

  outside(e: MouseEvent) {
    const acct = (this.host.nativeElement as HTMLElement).querySelector('.acct');
    if (this.acctOpen() && acct && !acct.contains(e.target as Node)) this.acctOpen.set(false);
  }
}
