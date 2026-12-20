import { Component, ElementRef, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AccountPanel } from './components/account-panel';
import { ToastHost } from './components/toast-host';
import { CoachService } from './core/coach.service';
import { REPO_URL } from './core/links';
import { MortgageStore } from './core/mortgage-store.service';
import { RetirementStore } from './core/retirement-store.service';
import { PfStore } from './core/pf-store.service';
import { SupabaseService } from './core/supabase.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AccountPanel, ToastHost],
  host: { '(document:click)': 'outside($event)', '(document:keydown.escape)': 'acctOpen.set(false)', '(window:resize)': 'movePill()' },
  template: `
    <div class="glint" aria-hidden="true"></div>
    <header class="bar">
      <a class="brand" routerLink="/">
        <span class="coin" aria-hidden="true">¢</span>
        <span>SpareChange</span>
      </a>

      <nav aria-label="Pages" #nav>
        <span class="pill" aria-hidden="true" [style.transform]="'translateX(' + pill().x + 'px)'" [style.width.px]="pill().w" [class.ready]="pill().w > 0"></span>
        <a routerLink="/overview" routerLinkActive="on">Overview</a>
        <a routerLink="/budget" routerLinkActive="on">Budget</a>
        <a routerLink="/net-worth" routerLinkActive="on">Net Worth</a>
        <a routerLink="/debt" routerLinkActive="on">Debt</a>
        <a routerLink="/mortgage" routerLinkActive="on">Mortgage Payoff</a>
        <a routerLink="/retirement" routerLinkActive="on">Retirement</a>
        <a routerLink="/about" routerLinkActive="on">About</a>
      </nav>

      <div class="right">
        @if (sb.user() && status() === 'error') {
          <span class="autosave err" role="status">Couldn't save <button class="retry" (click)="saveAll()">Retry</button></span>
        } @else {
          <a class="autosave" routerLink="/your-data" role="status" title="Where your numbers are saved" [class.pop]="justSaved()">
            @if (!sb.user()) {
              <svg viewBox="0 0 16 16" aria-hidden="true" class="ok"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
              <span class="long">Saved on this device</span>
            } @else if (status() === 'saved') {
              <svg viewBox="0 0 16 16" aria-hidden="true" class="ok" [class.draw]="justSaved()"><path d="M3 8.5l3.2 3L13 4.5" /></svg> Saved
            } @else {
              <span class="spin" aria-hidden="true"></span> Saving…
            }
          </a>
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
    <app-toast-host />

    <footer>
      <div class="foot">
        <div class="foot-brand">
          <a class="brand" routerLink="/"><span class="coin" aria-hidden="true">¢</span><span>SpareChange</span></a>
          <p>A friendly budget for everyday life, so you always know what you have left.</p>
        </div>
        <nav class="foot-links" aria-label="Footer">
          <div>
            <h4>Tools</h4>
            <a routerLink="/overview">Overview</a>
            <a routerLink="/budget">Budget</a>
            <a routerLink="/net-worth">Net Worth</a>
            <a routerLink="/debt">Debt</a>
            <a routerLink="/mortgage">Mortgage Payoff</a>
            <a routerLink="/retirement">Retirement</a>
          </div>
          <div>
            <h4>SpareChange</h4>
            <a routerLink="/about">About</a>
            <a routerLink="/your-data">Your Data</a>
            <a routerLink="/request-a-feature">Request a Feature</a>
            <a [href]="repo" target="_blank" rel="noopener">GitHub</a>
          </div>
        </nav>
      </div>
      <div class="legal">
        <span>© {{ year }} SpareChange. Made by Caitee Smith.</span>
        <span>For planning only; not financial, tax or legal advice.</span>
      </div>
    </footer>
  `,
  styles: `
    .bar {
      position: sticky; top: 0; z-index: 20;
      display: flex; align-items: center; gap: 14px 28px; flex-wrap: wrap;
      padding: 12px clamp(16px, 3.5vw, 44px);
      background: rgba(70, 30, 190, .94); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
      border-bottom: 1px solid rgba(255, 255, 255, .14);
      box-shadow: 0 8px 30px -12px rgba(16, 4, 60, .5);
    }
    .brand { display: flex; align-items: center; gap: 9px; text-decoration: none; color: var(--on-bg); font-size: 17px; font-weight: 600; letter-spacing: -0.02em; }
    .coin {
      width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center;
      font: 700 16px var(--font-num); color: #fff; background: linear-gradient(135deg, #ff8a3d, #ff4f8b 55%, #8b5cf6);
    }
    .bar nav { display: flex; gap: 2px; flex-wrap: wrap; }
    .bar nav { gap: 4px; position: relative; }
    .bar nav a { position: relative; z-index: 1; white-space: nowrap; color: var(--on-bg-2); text-decoration: none; padding: 6px 12px; font-size: 14px; font-weight: 500; border-radius: 8px; transition: color .2s; }
    .bar nav a:hover { color: var(--on-bg); }
    .bar nav a.on { color: var(--ink); }
    .pill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 8px; background: #fff; box-shadow: 0 1px 3px rgba(70, 30, 110, .14), inset 0 0 0 1px var(--line); opacity: 0; }
    .pill.ready { opacity: 1; transition: transform .45s var(--ease-spring), width .45s var(--ease-spring), opacity .2s; }
    .right { margin-left: auto; display: flex; align-items: center; gap: 12px; }
    .autosave { text-decoration: none; transition: background .2s; display: inline-flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 500; color: #fff; white-space: nowrap; background: rgba(20, 6, 70, .45); padding: 6px 12px; border-radius: 999px; }
    .autosave:hover { background: rgba(20, 6, 70, .7); }
    .autosave.err { background: #c0264d; }
    .autosave .ok { width: 15px; height: 15px; fill: none; stroke: #7ef0b8; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
    .autosave .ok.draw { stroke-dasharray: 16; stroke-dashoffset: 16; animation: draw .4s .05s var(--ease-out) forwards; }
    .autosave.pop { animation: pop .4s var(--ease-spring); }
    .retry { border: 0; background: #fff; color: var(--ink); font: inherit; font-size: 12px; font-weight: 600; padding: 3px 9px; border-radius: 999px; cursor: pointer; }
    @keyframes draw { to { stroke-dashoffset: 0; } }
    @keyframes pop { 40% { transform: scale(1.08); } }
    .spin { width: 12px; height: 12px; border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; animation: spin .7s linear infinite; }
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
    footer { margin-top: 24px; padding: 40px clamp(16px, 3.5vw, 44px) 24px; color: var(--on-bg-2); font-size: 14px; background: linear-gradient(180deg, #3a1aa8, #2e1388); border-top: 1px solid rgba(255, 255, 255, .12); }
    .foot, .legal { max-width: 1240px; margin: 0 auto; }
    .foot { display: flex; justify-content: space-between; gap: 32px 48px; flex-wrap: wrap; }
    .foot-brand { max-width: 320px; }
    .foot-brand p { margin: 10px 0 0; }
    .foot-links { display: flex; gap: 56px; }
    .foot-links div { display: flex; flex-direction: column; gap: 8px; }
    .foot-links h4 { color: var(--on-bg); font-size: 14px; font-weight: 600; letter-spacing: 0; margin-bottom: 4px; }
    .foot-links a { color: var(--on-bg-2); text-decoration: none; width: fit-content; transition: color .15s; }
    .foot-links a:hover { color: var(--on-bg); }
    .legal { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px 24px; margin-top: 32px; padding-top: 18px; border-top: 1px solid rgba(255, 255, 255, .12); font-size: 13px; color: rgba(255, 255, 255, .6); }

    @media (max-width: 860px) {
      .bar { gap: 10px 16px; }
      .bar nav { order: 3; width: 100%; overflow-x: auto; flex-wrap: nowrap; margin: 0 -12px; }
      .autosave .long { display: none; }
    }
  `,
})
export class App {
  readonly sb = inject(SupabaseService);
  private readonly pf = inject(PfStore);
  private readonly mtg = inject(MortgageStore);
  private readonly ret = inject(RetirementStore);
  private readonly coach = inject(CoachService); // starts cheering as soon as the app loads
  private readonly host = inject(ElementRef);
  readonly acctOpen = signal(false);
  readonly year = new Date().getFullYear();
  readonly repo = REPO_URL;
  readonly justSaved = signal(false);
  readonly pill = signal({ x: 0, w: 0 });
  private readonly nav = viewChild<ElementRef<HTMLElement>>('nav');

  readonly status = computed(() => {
    const a = this.pf.saveStatus().kind;
    const b = this.mtg.saveStatus().kind;
    const c = this.ret.saveStatus().kind;
    if (a === 'saving' || b === 'saving' || c === 'saving') return 'saving';
    if (this.pf.dirty() || this.mtg.dirty() || this.ret.dirty()) return [a, b, c].includes('error') ? 'error' : 'dirty';
    return 'saved';
  });

  constructor() {
    // Little check-mark pop each time an autosave lands.
    let prev = this.status();
    effect(() => {
      const now = this.status();
      if (prev === 'saving' && now === 'saved') {
        this.justSaved.set(true);
        setTimeout(() => this.justSaved.set(false), 1400);
      }
      prev = now;
    });
    const router = inject(Router);
    afterNextRender(() => {
      this.movePill();
      this.startShimmer();
    });
    router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => requestAnimationFrame(() => this.movePill()));
  }

  /**
   * Drives the shimmer: the light drifts slowly on its own, and scrolling pushes it along.
   * The position eases toward its target each frame, so fast scrolls glide instead of jumping.
   */
  private startShimmer() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = document.documentElement;
    let x = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const drift = (now / 1000) * 14; // px per second
      const target = drift + window.scrollY * 0.9;
      x += (target - x) * (1 - Math.exp(-dt / 220));
      root.style.setProperty('--glint-x', x.toFixed(1));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /** Slides the highlight under whichever tab is active. */
  movePill() {
    const nav = this.nav()?.nativeElement;
    const on = nav?.querySelector<HTMLElement>('a.on');
    if (!nav || !on) return this.pill.set({ x: 0, w: 0 });
    this.pill.set({ x: on.offsetLeft, w: on.offsetWidth });
  }

  /** Retry after a failed autosave. */
  async saveAll() {
    const jobs: Promise<void>[] = [];
    if (this.pf.dirty()) jobs.push(this.pf.save());
    if (this.mtg.dirty()) jobs.push(this.mtg.save());
    if (this.ret.dirty()) jobs.push(this.ret.save());
    await Promise.all(jobs);
  }

  outside(e: MouseEvent) {
    const acct = (this.host.nativeElement as HTMLElement).querySelector('.acct');
    if (this.acctOpen() && acct && !acct.contains(e.target as Node)) this.acctOpen.set(false);
  }
}
