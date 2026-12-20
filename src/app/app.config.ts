import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter, Routes, withComponentInputBinding, withInMemoryScrolling, withViewTransitions } from '@angular/router';

const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'overview' },
  { path: 'overview', title: 'SpareChange', loadComponent: () => import('./pages/overview').then((m) => m.OverviewPage) },
  { path: 'budget', title: 'Budget · SpareChange', loadComponent: () => import('./pages/budget').then((m) => m.BudgetPage) },
  { path: 'net-worth', title: 'Net worth · SpareChange', loadComponent: () => import('./pages/net-worth').then((m) => m.NetWorthPage) },
  { path: 'debt', title: 'Debt · SpareChange', loadComponent: () => import('./pages/debt').then((m) => m.DebtPage) },
  { path: 'retirement', title: 'Retirement · SpareChange', loadComponent: () => import('./pages/retirement').then((m) => m.RetirementPage) },
  { path: 'mortgage', title: 'Mortgage payoff · SpareChange', loadComponent: () => import('./pages/mortgage').then((m) => m.MortgagePage) },
  { path: 'reset-password', title: 'Reset Password · SpareChange', loadComponent: () => import('./pages/reset-password').then((m) => m.ResetPasswordPage) },
  { path: 'about', title: 'About · SpareChange', loadComponent: () => import('./pages/about').then((m) => m.AboutPage) },
  { path: 'your-data', title: 'Your Data · SpareChange', loadComponent: () => import('./pages/your-data').then((m) => m.YourDataPage) },
  { path: 'request-a-feature', title: 'Request a Feature · SpareChange', loadComponent: () => import('./pages/request-feature').then((m) => m.RequestFeaturePage) },
  { path: 'dashboard', redirectTo: 'overview' },
  { path: '**', redirectTo: 'overview' },
];

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }), withViewTransitions({ skipInitialTransition: true })),
  ],
};
