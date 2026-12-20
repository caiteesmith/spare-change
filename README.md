# SpareChange

*Know what you've got left after life's bills.*

A friendly, spreadsheet-style budget for everyday life, rebuilt in Angular from the original Streamlit app (formerly The Financial Breakdown). Use it without an account; log in to save your numbers and come back later. No bank connections, no scraping, everything is manual and transparent.

## What's inside

**Overview** is the whole month on one screen:
- The change jar: an animated jar of your monthly income that fills with living expenses, debt, saving and investing, with what's left on top as gold coins. Coins drop in when your spare change grows; the jar overflows in red when you're over budget.
- Coming in, going out, safe to spend per week and day, emergency minimum, net worth and debt payments
- Where the money goes, biggest expenses, and a needs/wants/saving split against the 50/30/20 rule of thumb
- Safety net (3, 6 and 12 months), debt-free date and payoff highlights, and assets vs. what you owe

**Budget**: income (with an optional gross-to-net paycheck breakdown), fixed bills, essentials, non-essentials, saving and investing, with running totals alongside.

**Net worth**: what you own and what you owe.

**Debt**: balances, rates and payments; payoff dates per debt, alerts when a payment doesn't cover interest, a debt-burden gauge, and highest-rate vs. smallest-balance payoff order.

**Mortgage Payoff**: payment from term or a known payment, full amortization schedule, extra monthly and one-time payments with interest and months saved, taxes, insurance, HOA, PMI and the estimated PMI drop-off at 80% LTV.

Everything autosaves: to the browser for guests, and to your account (a moment after you stop typing) when logged in. The header shows Saving… and Saved, with a Retry if a save fails. Numbers entered as a guest move into the account on first login.

**Retirement**: projects your savings to retirement in today's dollars, how long they last, the monthly income they support, and the extra saving needed to hit your income goal. Starts from your budget and net worth; return, inflation and tax assumptions are adjustable.

**About**, **Your Data** and **Request a Feature**: the story behind the app, a plain-language page on what's saved and how to clear it, and a form for suggesting features.

## Tech stack

- **Frontend:** Angular 22 (standalone components, signals, zoneless)
- **Backend:** Supabase Auth + Postgres via `@supabase/supabase-js`; no server of its own
- **Charts:** hand-built SVG, including the animated change jar; no charting library
- **Colors:** each budget category has its own color (fixed bills indigo, essentials sky, fun stuff pink, debt red, saving emerald, investing violet, spare change gold), used the same way in the jar, the charts and the Budget page.
- **Look:** diagonal violet background with a faint pattern of sparkles, dots and a few tilted coins that shimmer under soft bands of light that drift slowly and glide along as you scroll, crisp white cards with layered shadows, and the gradient (matching the favicon) on buttons, toggles, the jar card border and the spare change figure; Geist, self-hosted via Fontsource
- **Motion:** numbers count to new values and pulse, the active tab and toggles slide, bars, donut slices and the gauge needle animate, table rows ease in and out, Save confirms with a checkmark, and pages crossfade.
- **Encouragement:** the Budget page tracks progress through income, fixed bills, essentials, fun stuff and saving, checking each off with a short upbeat message. Coins burst when your spare change turns positive and when the budget is complete, and going over budget gets a kind, practical nudge instead of a scolding. All of it switches off with the system reduce-motion setting.
- **Tests:** Vitest via the Angular CLI test builder

## Project layout

```
src/app/
  app.ts, app.config.ts        Shell (sidebar, theme) and routes
  core/
    models.ts                  Row types, table columns, default rows
    pf-calcs.ts                Dashboard math (port of tools/pf_calcs.py)
    pf-payload.ts              State <-> pf_state JSON (port of tools/pf_state.py)
    mortgage.ts                Amortization math (port of tools/mortgage_payoff.py)
    pf-store.service.ts        Budget state, load/save, unsaved-change tracking
    mortgage-store.service.ts  Mortgage inputs, results, load/save
    supabase.service.ts        Client, auth session, state table reads/writes
  components/                  Change jar, editable table, metric, charts, account panel
  pages/                       Overview, Budget, Net worth, Debt, Mortgage, About
```

## Setup

1. Use Node 24 (`nvm use` reads `.nvmrc`), then `npm install`
2. Put the Supabase URL and anon/publishable key from the old Streamlit secrets (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) in `src/environments/environment.ts`.
3. `npm run dev` (or `npm start`) and open http://localhost:4200

The app reuses the existing `pf_state` and `mtg_state` tables (one row per user: `user_id`, `data` jsonb) and reads and writes the same JSON shape the Streamlit app did, so saved data carries over with no migration.

Saved retirement plans go to a `ret_state` table (same shape and row-level security as `mtg_state`). Run `supabase/ret_state.sql` once in the Supabase SQL editor to create it.

Feature requests go to a `feature_requests` table. Run `supabase/feature_requests.sql` once in the Supabase SQL editor to create it. Anyone can add a request, but nobody can read them through the app; read them in the Supabase Table Editor.

If you add the Netlify site to Supabase, also add its URL under Authentication > URL Configuration so the sign-up confirmation email links back to the right place. For password resets, also add `https://<your-site>/reset-password` and `http://localhost:4200/reset-password` under Redirect URLs.

## Deploying

`netlify.toml` builds with `npm run build`, publishes `dist/spare-change/browser`, and rewrites every path to `index.html` so deep links work.

## Tests

`npm test` covers the cash-flow, debt and mortgage math and the save/load round trip. During the port, the debt and mortgage functions were also checked against the original Python on hundreds of random inputs, matching to the cent on every schedule row.

## Differences from the Streamlit version

- Tables update live and everything autosaves.
- With the paycheck breakdown off, its deductions are ignored everywhere (the old app zeroed them when you saved with the toggle off).
- Logging out clears the numbers on screen.
- New name, the change jar, a one-screen overview with editing split into its own pages, a modern dark look, and a layout that works on a phone.
