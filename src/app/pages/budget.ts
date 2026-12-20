// Monthly cash flow: income, bills, spending, saving and investing (tools/pf_ui_*.py).
// One card per category, each with its own color so it matches the jar and charts.
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EditTable } from '../components/edit-table';
import { Num } from '../components/num';
import { BudgetProgress } from '../components/budget-progress';
import { CoinBurst } from '../components/coin-burst';
import { CatIcon } from '../components/cat-icon';
import { CoachService } from '../core/coach.service';
import { money, money0f, num } from '../core/format';
import { Deductions, Row, TABLE_COLUMNS, TableKey } from '../core/models';
import { PfStore } from '../core/pf-store.service';

interface Section { key: TableKey; id: string; title: string; hint: string; color: string; icon: string }

@Component({
  selector: 'app-budget',
  imports: [EditTable, RouterLink, Num, BudgetProgress, CoinBurst, CatIcon],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>Budget</h1>
          <p>Use monthly amounts. For yearly bills, divide by 12. Everything adds up as you type.</p>
        </div>
      </header>

      <div class="layout">
        <div class="main">
          <app-budget-progress />

          <!-- Income -->
          <section class="card cat" id="income" style="--cat: var(--c-income)">
            <header class="cat-head">
              <app-cat-icon name="income" />
              <div><h2>Income</h2><p>Every paycheck and side gig coming in.</p></div>
              <b class="cat-total"><app-num [value]="m().totalIncome" /></b>
            </header>
            <app-edit-table caption="Income" accent="var(--c-income)" [columns]="cols.income" [rows]="rows('income')"
              totalKey="Monthly Amount" (rowsChange)="set('income', $event)" />

            <div class="breakdown">
              <label class="switch">
                <input type="checkbox" [checked]="s().useBreakdown" (change)="store.setUseBreakdown($any($event.target).checked)" />
                These are gross amounts; subtract taxes and paycheck deductions
              </label>
              @if (s().useBreakdown) {
                <div class="ded">
                  @for (f of deductionFields; track f.key) {
                    <label class="field">{{ f.label }}
                      <span class="money-in">
                        <input type="number" min="0" step="25" inputmode="decimal" placeholder="0"
                          [value]="s().deductions[f.key] || ''" (input)="setDeduction(f.key, $any($event.target).value)" />
                      </span>
                      @if (f.help) { <span class="hint">{{ f.help }}</span> }
                    </label>
                  }
                </div>
                <p class="small muted net">Take-home: <b>{{ money(m().netIncome) }}</b></p>
              }
            </div>
          </section>

          <details class="x tips">
            <summary>Tip: where to find everything you spend</summary>
            <div class="body small">
              <ul class="plain">
                <li><b>Bank and card statements:</b> scan the last 1 to 2 months for repeat charges, fees and interest</li>
                <li><b>Amazon:</b> Subscribe &amp; Save and recurring household orders</li>
                <li><b>Apple and Google:</b> storage plans and app subscriptions</li>
                <li><b>Streaming and memberships:</b> video, music, gym, clubs</li>
              </ul>
            </div>
          </details>

          @for (sec of spending; track sec.key) {
            <section class="card cat" [id]="sec.id" [style.--cat]="sec.color">
              <header class="cat-head">
                <app-cat-icon [name]="sec.icon" />
                <div><h2>{{ sec.title }}</h2><p>{{ sec.hint }}</p></div>
                <b class="cat-total"><app-num [value]="totalOf(sec.key)" /></b>
              </header>
              <app-edit-table [caption]="sec.title" [accent]="sec.color" [columns]="cols[sec.key]" [rows]="rows(sec.key)"
                totalKey="Monthly Amount" (rowsChange)="set(sec.key, $event)" />
            </section>
          }

          <section class="card reset" id="start-over">
            <h3>Start over</h3>
            <p class="small muted">Clears every table back to the starting rows. If you're logged in, this also clears the numbers saved in your account.</p>
            @if (confirmReset()) {
              <button class="btn danger" (click)="store.reset(); confirmReset.set(false)">Yes, clear everything</button>
              <button class="btn quiet" (click)="confirmReset.set(false)">Keep my numbers</button>
            } @else {
              <button class="btn" (click)="confirmReset.set(true)">Clear all numbers</button>
            }
          </section>
        </div>

        <aside class="card totals" aria-label="Running totals">
          <h3>This month</h3>
          <div class="in"><span>Coming in</span><b><app-num [value]="m().netIncome" /></b></div>
          <ul>
            @for (t of outflows(); track t.label) {
              <li [class.zero]="!t.value">
                <span><i [style.background]="t.color"></i>{{ t.label }}@if (t.link) { <a [routerLink]="t.link">edit</a> }</span>
                <b><app-num [value]="t.value" /></b>
              </li>
            }
          </ul>
          <div class="spare" [class.neg]="m().remaining < 0">
            <app-coin-burst [trigger]="coach.spareBurst()" />
            <span>{{ m().remaining < 0 ? 'Short by' : 'Spare change' }}</span>
            <b><app-num [value]="m().remaining" format="money" [abs]="true" /></b>
            @if (m().remaining > 0) { <small>{{ money0f(m().remaining / 4.33) }} a week, {{ money0f(m().remaining / 30.4) }} a day</small> }
          </div>
          <a class="btn full" routerLink="/overview">See the overview</a>
        </aside>
      </div>
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 22px; align-items: start; }
    .main { display: grid; gap: 16px; }
    .main .card + .card { margin-top: 0; }
    .cat, .reset { scroll-margin-top: 80px; }
    .cat-head { display: grid; grid-template-columns: auto 1fr auto; gap: 12px; align-items: center; margin-bottom: 14px; }
    .cat-head h2 { font-size: 18px; }
    .cat-head p { margin: 1px 0 0; font-size: 13px; color: var(--ink-2); }
    .cat-total { font-size: 20px; font-weight: 600; letter-spacing: -0.02em; color: color-mix(in srgb, var(--cat) 78%, #000); }
    .breakdown { margin-top: 14px; }
    .ded { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
    .net { margin: 12px 0 0; }
    .tips { margin: 0; }
    .reset .btn { margin-right: 8px; }
    .totals { position: sticky; top: 84px; }
    .in { display: flex; justify-content: space-between; font-size: 15px; padding: 4px 0 10px; border-bottom: 1px solid var(--line); margin-bottom: 4px; }
    .in b { color: color-mix(in srgb, var(--c-income) 80%, #000); font-weight: 600; }
    .totals ul { list-style: none; margin: 0; padding: 0; font-size: 14px; }
    .totals li { display: flex; justify-content: space-between; gap: 10px; padding: 6px 0; transition: opacity .2s; }
    .totals li.zero { opacity: .45; }
    .totals li span { color: var(--ink-2); display: flex; align-items: center; gap: 8px; }
    .totals li a { font-size: 12px; }
    .totals li b { font-weight: 500; }
    .totals li b::before { content: '−'; color: var(--ink-3); margin-right: 3px; }
    .totals i { width: 10px; height: 10px; border-radius: 3px; }
    .spare { position: relative; transition: background .3s, border-color .3s; margin: 14px 0 16px; padding: 14px; border: 1px solid rgba(245, 158, 11, .4); border-radius: 12px; background: #fff7e6; display: grid; }
    .spare span { color: var(--ink-2); font-size: 13px; }
    .spare b { font-size: 28px; font-weight: 600; letter-spacing: -0.03em; color: #c2610c; }
    .spare small { color: var(--ink-2); font-size: 13px; }
    .spare.neg { border-color: var(--bad); background: var(--bad-wash); }
    .spare.neg span, .spare.neg b { color: var(--bad); }
    @media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } .totals { position: static; order: -1; } }
    @media (max-width: 640px) { .ded { grid-template-columns: 1fr; } .cat-head { grid-template-columns: auto 1fr; } .cat-total { grid-column: 2; } }
  `,
})
export class BudgetPage {
  readonly store = inject(PfStore);
  readonly coach = inject(CoachService);
  readonly m = this.store.metrics;
  readonly s = this.store.state;
  readonly cols = TABLE_COLUMNS;
  readonly confirmReset = signal(false);
  money = money;
  money0f = money0f;

  readonly spending: Section[] = [
    { key: 'fixed_expenses', id: 'fixed', title: 'Fixed bills', hint: 'Same amount every month: rent, car payment, phone.', color: 'var(--c-fixed)', icon: 'fixed' },
    { key: 'essential_expenses', id: 'essentials', title: 'Essentials', hint: "Needed, but the amount varies: groceries, gas, utilities.", color: 'var(--c-essentials)', icon: 'essentials' },
    { key: 'nonessential_expenses', id: 'fun', title: 'Fun stuff', hint: 'The extras: dining out, subscriptions, shopping, travel.', color: 'var(--c-fun)', icon: 'fun' },
    { key: 'saving', id: 'saving', title: 'Saving', hint: 'What you set aside each month for goals and emergencies.', color: 'var(--c-saving)', icon: 'saving' },
    { key: 'investing', id: 'investing', title: 'Investing', hint: 'Retirement and brokerage contributions you make yourself.', color: 'var(--c-investing)', icon: 'investing' },
  ];

  readonly deductionFields: { key: keyof Deductions; label: string; help?: string }[] = [
    { key: 'taxes', label: 'Taxes' },
    { key: 'retirement', label: 'Retirement (yours)' },
    { key: 'benefits', label: 'Benefits' },
    { key: 'otherSsi', label: 'Other/SSI' },
    { key: 'match', label: 'Company match', help: 'Counts as retirement savings; does not reduce take-home.' },
  ];

  outflows() {
    const m = this.m();
    return [
      { label: 'Fixed bills', value: m.fixedTotal, color: 'var(--c-fixed)' },
      { label: 'Essentials', value: m.essentialTotal, color: 'var(--c-essentials)' },
      { label: 'Fun stuff', value: m.nonessentialTotal, color: 'var(--c-fun)' },
      { label: 'Debt payments', value: m.totalMonthlyDebtPayments, color: 'var(--c-debt)', link: '/debt' },
      { label: 'Saving', value: m.savingTotal, color: 'var(--c-saving)' },
      { label: 'Investing', value: m.investingCashflow, color: 'var(--c-investing)' },
    ];
  }

  totalOf(key: TableKey) {
    const m = this.m();
    return { fixed_expenses: m.fixedTotal, essential_expenses: m.essentialTotal, nonessential_expenses: m.nonessentialTotal, saving: m.savingTotal, investing: m.investingTotal }[key as 'saving'] ?? 0;
  }

  rows(key: TableKey): Row[] {
    return this.s().tables[key] as unknown as Row[];
  }

  set(key: TableKey, rows: Row[]) {
    this.store.setTable(key, rows);
  }

  setDeduction(key: keyof Deductions, raw: string) {
    this.store.setDeduction(key, Math.max(0, num(raw)));
  }
}
