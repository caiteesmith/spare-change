import { Component, ElementRef, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AccountPanel } from './components/account-panel';
import { MortgageStore } from './core/mortgage-store.service';
import { PfStore } from './core/pf-store.service';
import { SupabaseService } from './core/supabase.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AccountPanel],
  host: { '(document:click)': 'outside($event)', '(document:keydown.escape)': 'acctOpen.set(false)', '(window:resize)': 'movePill()' },
  template: `
    <header class="bar">
      <a class="brand" routerLink="/">
        <span class="coin" aria-hidden="true">¢</span>
        <span>SpareChange</span>
      </a>

      <nav aria-label="Pages" #nav>
        <span class="pill" aria-hidden="true" [style.transform]="'translateX(' + pill().x + 'px)'" [style.width.px]="pill().w" [class.ready]="pill().w > 0"></span>
        <a routerLink="/overview" routerLinkActive="on">Overview</a>
        <a routerLink="/budget" routerLinkActive="on">Budget</a>
        <a routerLink="/net-worth" routerLinkActive="on">Net worth</a>
        <a routerLink="/debt" routerLinkActive="on">Debt</a>
        <a routerLink="/mortgage" routerLinkActive="on">Mortgage payoff</a>
      </nav>

      <div class="right">
        @if (sb.user()) {
          <span class="status small" role="status">
            @switch (status()) {
              @case ('saving') { Saving… }
              @case ('error') { <span class="error">Save failed</span> }
              @case ('dirty') { <span class="dot" aria-hidden="true"></span>Unsaved changes }
              @default { All changes saved }
            }
          </span>
          <button class="btn save" [class.primary]="status() !== 'saved'" [class.done]="justSaved()" (click)="saveAll()"
            [disabled]="status() === 'saving' || status() === 'saved'">
            @if (justSaved()) {
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" /></svg> Saved
            } @else if (status() === 'saving') {
              <span class="spin" aria-hidden="true"></span> Saving
            } @else {
              Save
            }
          </button>
        }
        <div class="acct">
          <button class="btn" (click)="acctOpen.set(!acctOpen())" [attr.aria-expanded]="acctOpen()">
            {{ sb.user() ? 'Account' : 'Log in' }}
          </button>
          @if (acctOpen()) {
            <div class="pop" role="dialog" aria-label="Account" animate.enter="pop-in" animate.leave="pop-out"><app-account-panel /></div>
          }
        </div>
      </div>
    </header>

    <main><router-outlet /></main>

    <footer>
      <p>
        Your numbers stay in this browser until you log in and press Save. Nothing here connects to a bank.
        <a routerLink="/about">About SpareChange</a>
      </p>
    </footer>
  `,
  styles: `
    .bar {
      position: sticky; top: 0; z-index: 20;
      display: flex; align-items: center; gap: 14px 28px; flex-wrap: wrap;
      padding: 12px clamp(16px, 3.5vw, 44px);
      background: rgba(66, 26, 180, .6); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
      border-bottom: 1px solid rgba(255, 255, 255, .14);
      box-shadow: 0 8px 30px -12px rgba(16, 4, 60, .5);
    }
    .brand { display: flex; align-items: center; gap: 9px; text-decoration: none; color: var(--on-bg); font-size: 17px; font-weight: 600; letter-spacing: -0.02em; }
    .coin {
      width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center;
      font: 700 16px var(--font-num); color: #fff; background: linear-gradient(135deg, #ff8a3d, #ff4f8b 55%, #8b5cf6);
    }
    nav { display: flex; gap: 2px; flex-wrap: wrap; }
    nav { gap: 4px; position: relative; }
    nav a { position: relative; z-index: 1; white-space: nowrap; color: var(--on-bg-2); text-decoration: none; padding: 6px 12px; font-size: 14px; font-weight: 500; border-radius: 8px; transition: color .2s; }
    nav a:hover { color: var(--on-bg); }
    nav a.on { color: var(--ink); }
    .pill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 8px; background: #fff; box-shadow: 0 1px 3px rgba(70, 30, 110, .14), inset 0 0 0 1px var(--line); opacity: 0; }
    .pill.ready { opacity: 1; transition: transform .45s var(--ease-spring), width .45s var(--ease-spring), opacity .2s; }
    .right { margin-left: auto; display: flex; align-items: center; gap: 12px; }
    .status { color: var(--on-bg-2); display: inline-flex; align-items: center; gap: 7px; }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: #ffb25b; animation: breathe 2s ease-in-out infinite; }
    @keyframes breathe { 50% { opacity: .35; } }
    .save { display: inline-flex; align-items: center; gap: 6px; min-width: 84px; justify-content: center; }
    .save svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 16; stroke-dashoffset: 16; animation: draw .4s .05s var(--ease-out) forwards; }
    .save.done { color: var(--good); background: #fff; border-color: rgba(18, 153, 106, .4); animation: pop .35s var(--ease-spring); }
    .save.done:disabled { opacity: 1; }
    @keyframes draw { to { stroke-dashoffset: 0; } }
    @keyframes pop { 40% { transform: scale(1.06); } }
    .spin { width: 13px; height: 13px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; animation: spin .7s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .pop-in { animation: pop-in .22s var(--ease-out); transform-origin: top right; }
    .pop-out { animation: pop-in .15s ease-in reverse forwards; transform-origin: top right; }
    @keyframes pop-in { from { opacity: 0; transform: translateY(-6px) scale(.97); } }
    .acct { position: relative; }
    .pop {
      position: absolute; right: 0; top: calc(100% + 8px); width: 300px; padding: 16px;
      background: rgba(255, 255, 255, .95); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 24px 60px -16px rgba(80, 30, 120, .35);
    }
    main { flex: 1; padding: 32px clamp(16px, 3.5vw, 44px) 40px; }
    footer { padding: 16px clamp(16px, 3.5vw, 44px) 22px; color: var(--on-bg-2); font-size: 13px; border-top: 1px solid rgba(255, 255, 255, .12); }
    footer p { max-width: 1240px; margin: 0 auto; }
    footer a { margin-left: 6px; color: var(--on-bg); }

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
  readonly justSaved = signal(false);
  readonly pill = signal({ x: 0, w: 0 });
  private readonly nav = viewChild<ElementRef<HTMLElement>>('nav');

  readonly status = computed(() => {
    const a = this.pf.saveStatus().kind;
    const b = this.mtg.saveStatus().kind;
    if (a === 'saving' || b === 'saving') return 'saving';
    if (this.pf.dirty() || this.mtg.dirty()) return a === 'error' || b === 'error' ? 'error' : 'dirty';
    return 'saved';
  });

  constructor() {
    const router = inject(Router);
    afterNextRender(() => this.movePill());
    router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => requestAnimationFrame(() => this.movePill()));
  }

  /** Slides the highlight under whichever tab is active. */
  movePill() {
    const nav = this.nav()?.nativeElement;
    const on = nav?.querySelector<HTMLElement>('a.on');
    if (!nav || !on) return this.pill.set({ x: 0, w: 0 });
    this.pill.set({ x: on.offsetLeft, w: on.offsetWidth });
  }

  async saveAll() {
    const jobs: Promise<void>[] = [];
    if (this.pf.dirty()) jobs.push(this.pf.save());
    if (this.mtg.dirty()) jobs.push(this.mtg.save());
    await Promise.all(jobs);
    if (this.status() === 'saved') {
      this.justSaved.set(true);
      setTimeout(() => this.justSaved.set(false), 1800);
    }
  }

  outside(e: MouseEvent) {
    const acct = (this.host.nativeElement as HTMLElement).querySelector('.acct');
    if (this.acctOpen() && acct && !acct.contains(e.target as Node)) this.acctOpen.set(false);
  }
}
