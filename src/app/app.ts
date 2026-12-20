import { Component, effect, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AccountPanel } from './components/account-panel';

type Theme = 'light' | 'dark';

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem('tfb-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {}
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AccountPanel],
  template: `
    <div class="shell">
      <aside class="side" [class.open]="menuOpen()">
        <div class="brand">
          <span class="mark" aria-hidden="true">
            <svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M19.6 11.6a5.6 5.6 0 1 0 0 8.8M16 8.5v15" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>
          </span>
          <span class="name">Spare<br />Change</span>
        </div>

        <nav aria-label="Pages" (click)="menuOpen.set(false)">
          <a routerLink="/dashboard" routerLinkActive="on">Budget Dashboard</a>
          <a routerLink="/mortgage" routerLinkActive="on">Mortgage Payoff Calculator</a>
          <a routerLink="/about" routerLinkActive="on">About</a>
        </nav>

        <div class="acct"><app-account-panel /></div>

        <button class="theme" (click)="toggleTheme()" [attr.aria-label]="'Switch to ' + (theme() === 'dark' ? 'light' : 'dark') + ' theme'">
          {{ theme() === 'dark' ? 'Light theme' : 'Dark theme' }}
        </button>
      </aside>

      <header class="topbar">
        <button class="menu" (click)="menuOpen.set(!menuOpen())" [attr.aria-expanded]="menuOpen()" aria-label="Menu">☰</button>
        <span class="brand-sm">Spare Change</span>
      </header>

      <main><router-outlet /></main>
    </div>
  `,
  styles: `
    .shell { display: grid; grid-template-columns: 260px 1fr; min-height: 100vh; }
    .side { position: sticky; top: 0; height: 100vh; overflow-y: auto; padding: 22px 18px; border-right: 1px solid var(--rule); background: var(--paper-2); display: flex; flex-direction: column; gap: 22px; }
    .brand { display: flex; gap: 10px; align-items: center; font-family: var(--font-display); font-weight: 600; font-size: 18px; line-height: 1.15; }
    .mark { width: 38px; height: 38px; border-radius: 11px; background: conic-gradient(from 200deg, var(--c-debt), var(--accent), var(--c-investing), var(--c-living), var(--c-balance), var(--c-debt)); display: grid; place-items: center; flex: none; box-shadow: 0 6px 16px -6px rgba(123, 47, 247, .55); }
    .mark svg { width: 24px; }
    .name { font-size: 20px; }
    nav { display: grid; gap: 2px; }
    nav a { text-decoration: none; color: var(--ink-2); padding: 8px 10px; border-radius: 9px; font-size: 14px; font-weight: 500; }
    nav a:hover { background: var(--rule-2); color: var(--ink); }
    nav a.on { background: var(--accent-wash); color: var(--ink); font-weight: 700; box-shadow: inset 4px 0 0 var(--accent); }
    .acct { border-top: 1px solid var(--rule); padding-top: 18px; }
    .theme { margin-top: auto; align-self: start; border: 0; background: none; color: var(--ink-3); font: inherit; font-size: 13px; cursor: pointer; padding: 4px 0; }
    .theme:hover { color: var(--ink); }
    .topbar { display: none; }
    main { min-width: 0; padding: 32px clamp(16px, 3.5vw, 44px) 64px; }

    @media (max-width: 900px) {
      .shell { grid-template-columns: 1fr; }
      .topbar { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--rule); background: var(--paper-2); position: sticky; top: 0; z-index: 20; }
      .menu { border: 1px solid var(--rule); background: var(--sheet); color: var(--ink); border-radius: 8px; width: 36px; height: 36px; font-size: 16px; cursor: pointer; }
      .brand-sm { font-family: var(--font-display); font-weight: 600; }
      .side { position: fixed; z-index: 30; inset: 0 auto 0 0; width: 280px; transform: translateX(-100%); transition: transform .2s; visibility: hidden; }
      .side.open { transform: none; visibility: visible; box-shadow: 0 0 40px rgba(0,0,0,.2); }
      main { padding-top: 20px; }
    }
  `,
})
export class App {
  readonly theme = signal<Theme>(initialTheme());
  readonly menuOpen = signal(false);

  constructor() {
    effect(() => {
      document.documentElement.dataset['theme'] = this.theme();
      try {
        localStorage.setItem('tfb-theme', this.theme());
      } catch {}
    });
  }

  toggleTheme() {
    this.theme.update((t) => (t === 'dark' ? 'light' : 'dark'));
  }
}
