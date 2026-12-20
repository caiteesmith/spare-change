import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter, Routes, withComponentInputBinding, withInMemoryScrolling, withViewTransitions } from '@angular/router';

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'overview' },
  { path: 'overview', title: 'Spare Change', loadComponent: () => import('./pages/overview').then((m) => m.OverviewPage) },
  { path: 'budget', title: 'Budget · Spare Change', loadComponent: () => import('./pages/budget').then((m) => m.BudgetPage) },
  { path: 'net-worth', title: 'Net worth · Spare Change', loadComponent: () => import('./pages/net-worth').then((m) => m.NetWorthPage) },
  { path: 'debt', title: 'Debt · Spare Change', loadComponent: () => import('./pages/debt').then((m) => m.DebtPage) },
  { path: 'mortgage', title: 'Mortgage payoff · Spare Change', loadComponent: () => import('./pages/mortgage').then((m) => m.MortgagePage) },
  { path: 'about', title: 'About · Spare Change', loadComponent: () => import('./pages/about').then((m) => m.AboutPage) },
  { path: 'dashboard', redirectTo: 'overview' },
  { path: '**', redirectTo: 'overview' },
];

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top' }), withViewTransitions({ skipInitialTransition: true })),
  ],
};
