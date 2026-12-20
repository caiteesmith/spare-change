# Spare Change

*Know what you've got left after life's bills.*

A friendly, spreadsheet-style budget for everyday life, rebuilt in Angular from the original Streamlit app (formerly The Financial Breakdown). Use it without an account; log in to save your numbers and come back later. No bank connections, no scraping, everything is manual and transparent.

## What's inside

**Budget Dashboard**
- The change jar: an animated jar of your monthly income that fills with living expenses, debt, saving and investing, with what's left on top as gold coins. Coins drop in when your spare change grows, and the jar overflows in red when you're over budget.
- Monthly cash flow: income, fixed, essential and non-essential expenses, saving and investing, in editable tables that recalculate as you type
- Optional paycheck breakdown (gross to net) with taxes, employee retirement, benefits, other/SSI, and company match
- Summary: what's left monthly, biweekly, weekly and daily, a needs/wants/save split, and a plain-language check-in
- Emergency minimum: fixed bills + essentials + minimum debt payments, at 1, 3, 6 and 12 months
- Net worth: assets and liabilities
- Consumer debt: per-debt and overall payoff estimates, alerts when a payment doesn't cover interest, a debt-burden gauge, and avalanche vs. snowball payoff order

**Mortgage Payoff Calculator**
- Payment from term, or enter a known payment
- Full amortization schedule, total interest, payoff date
- Extra monthly and one-time payments, with interest and months saved
- Taxes, insurance, HOA, PMI, and the estimated PMI drop-off at 80% LTV

## Tech stack

- **Frontend:** Angular 22 (standalone components, signals, zoneless)
- **Backend:** Supabase Auth + Postgres via `@supabase/supabase-js`; no server of its own
- **Charts:** hand-built SVG, including the animated change jar; no charting library
- **Look:** "Treasure chest" palette (gold, ruby, emerald, sapphire, amethyst) with light and dark themes
- **Fonts:** Fraunces and Public Sans, self-hosted via Fontsource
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
    pf-store.service.ts        Dashboard state, load/save
    mortgage-store.service.ts  Mortgage inputs, results, load/save
    supabase.service.ts        Client, auth session, state table reads/writes
  components/                  Change jar, editable table, metric, charts, summary panel, account panel
  pages/                       Dashboard, Mortgage, About
```

## Setup

1. `npm install`
2. Put the Supabase URL and anon/publishable key from the old Streamlit secrets (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) in `src/environments/environment.ts`.
3. `npm start` and open http://localhost:4200

The app reuses the existing `pf_state` and `mtg_state` tables (one row per user: `user_id`, `data` jsonb) and reads and writes the same JSON shape the Streamlit app did, so saved data carries over with no migration.

If you add the Netlify site to Supabase, also add its URL under Authentication > URL Configuration so the sign-up confirmation email links back to the right place.

## Deploying

`netlify.toml` builds with `npm run build`, publishes `dist/spare-change/browser`, and rewrites every path to `index.html` so deep links work.

## Tests

`npm test` covers the cash-flow, debt and mortgage math and the save/load round trip. During the port, the debt and mortgage functions were also checked against the original Python on hundreds of random inputs, matching to the cent on every schedule row.

## Differences from the Streamlit version

- Tables update live; there are no per-tab Save buttons. Saving to your account is still one explicit **Save my data** click.
- With the paycheck breakdown off, its deductions are ignored everywhere (the old app zeroed them when you saved with the toggle off).
- Logging out clears the numbers on screen.
- New name, a brighter palette, the change jar, light and dark themes, and a layout that works on a phone.
