// Monthly cash flow: income, bills and spending, saving and investing (tools/pf_ui_*.py).
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EditTable } from '../components/edit-table';
import { Num } from '../components/num';
import { BudgetProgress } from '../components/budget-progress';
import { CoinBurst } from '../components/coin-burst';
import { CoachService } from '../core/coach.service';
import { money, money0f, num } from '../core/format';
import { Deductions, Row, TABLE_COLUMNS, TableKey } from '../core/models';
import { PfStore } from '../core/pf-store.service';

@Component({
  selector: 'app-budget',
  imports: [EditTable, RouterLink, Num, BudgetProgress, CoinBurst],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>Budget</h1>
          <p>Monthly amounts. Totals update as you type; convert yearly bills by dividing by 12.</p>
        </div>
      </header>

      <div class="layout">
        <div class="main">
          <app-budget-progress />
          <section class="card" id="income">
            <h2>Income</h2>
            <p class="small muted">Every source of money coming in, including side income.</p>
            <app-edit-table caption="Income" [columns]="cols.income" [rows]="rows('income')" totalKey="Monthly Amount" (rowsChange)="set('income', $event)" />

            <div class="breakdown">
              <label class="switch">
                <input type="checkbox" [checked]="s().useBreakdown" (change)="store.setUseBreakdown($any($event.target).checked)" />
                My income above is gross pay; subtract paycheck deductions
              </label>
              @if (s().useBreakdown) {
                <div class="ded">
                  @for (f of deductionFields; track f.key) {
                    <label class="field">{{ f.label }}
                      <span class="money-in">
                        <input type="number" min="0" step="25" inputmode="decimal" placeholder="0.00"
                          [value]="s().deductions[f.key] || ''" (input)="setDeduction(f.key, $any($event.target).value)" />
                      </span>
                      @if (f.help) { <span class="hint">{{ f.help }}</span> }
                    </label>
                  }
                </div>
                <p class="small muted net">Take-home: <b>{{ money(m().netIncome) }}</b> ({{ money(m().totalIncome) }} gross minus {{ money(m().manualDeductionsTotal) }})</p>
              }
            </div>
          </section>

          <section class="card" id="spending">
            <h2>Bills and spending</h2>
            <details class="x tips">
              <summary>Where to look so nothing gets missed</summary>
              <div class="body small">
                <ul class="plain">
                  <li><b>Bank and card statements:</b> search common merchants; watch for fees and interest</li>
                  <li><b>Amazon:</b> Subscribe &amp; Save, recurring household orders</li>
                  <li><b>Apple and Google:</b> storage plans, app subscriptions</li>
                  <li><b>Streaming and memberships:</b> video, music, gym, clubs, Patreon</li>
                  <li><b>Gaming:</b> online passes, subscriptions, in-game purchases</li>
                </ul>
              </div>
            </details>
            <h3 class="tbl-h">Fixed bills <small>the same every month</small></h3>
            <app-edit-table caption="Fixed bills" [columns]="cols.fixed_expenses" [rows]="rows('fixed_expenses')" totalKey="Monthly Amount" (rowsChange)="set('fixed_expenses', $event)" />
            <h3 class="tbl-h">Essentials <small>needed, but they vary</small></h3>
            <app-edit-table caption="Essentials" [columns]="cols.essential_expenses" [rows]="rows('essential_expenses')" totalKey="Monthly Amount" (rowsChange)="set('essential_expenses', $event)" />
            <h3 class="tbl-h">Non-essentials <small>the fun stuff</small></h3>
            <app-edit-table caption="Non-essentials" [columns]="cols.nonessential_expenses" [rows]="rows('nonessential_expenses')" totalKey="Monthly Amount" (rowsChange)="set('nonessential_expenses', $event)" />
          </section>

          <section class="card" id="saving">
            <h2>Saving and investing</h2>
            <p class="small muted">What you actually put away each month. Many planners suggest about 15% of gross pay toward retirement, match included; it's a reference point, not a rule.</p>
            <h3 class="tbl-h">Saving</h3>
            <app-edit-table caption="Saving" [columns]="cols.saving" [rows]="rows('saving')" totalKey="Monthly Amount" (rowsChange)="set('saving', $event)" />
            <h3 class="tbl-h">Investing</h3>
            <app-edit-table caption="Investing" [columns]="cols.investing" [rows]="rows('investing')" totalKey="Monthly Amount" (rowsChange)="set('investing', $event)" />
          </section>

          <section class="card reset">
            <h3>Start over</h3>
            <p class="small muted">Clears every table back to the starting rows on this device. Anything saved to your account stays until you press Save again.</p>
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
          <ul>
            <li><span>Coming in</span><b><app-num [value]="m().netIncome" /></b></li>
            <li class="out"><span><i style="background: var(--c-living)"></i>Fixed bills</span><b><app-num [value]="m().fixedTotal" /></b></li>
            <li class="out"><span><i style="background: var(--c-living)"></i>Essentials</span><b><app-num [value]="m().essentialTotal" /></b></li>
            <li class="out"><span><i style="background: var(--c-living)"></i>Non-essentials</span><b><app-num [value]="m().nonessentialTotal" /></b></li>
            <li class="out"><span><i style="background: var(--c-debt)"></i>Debt payments <a routerLink="/debt">edit</a></span><b><app-num [value]="m().totalMonthlyDebtPayments" /></b></li>
            <li class="out"><span><i style="background: var(--c-saving)"></i>Saving</span><b><app-num [value]="m().savingTotal" /></b></li>
            <li class="out"><span><i style="background: var(--c-investing)"></i>Investing</span><b><app-num [value]="m().investingCashflow" /></b></li>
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
    .main { display: grid; gap: 18px; }
    .main .card + .card { margin-top: 0; }
    .main section.card { scroll-margin-top: 80px; }
    h2 { margin-bottom: 6px; }
    .tbl-h { font-size: 14px; margin: 20px 0 8px; }
    .tbl-h small { font-size: 13px; color: var(--ink-3); font-weight: 400; margin-left: 6px; }
    .breakdown { margin-top: 18px; }
    .ded { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
    .net { margin: 12px 0 0; }
    .tips { margin: 10px 0 0; }
    .reset .btn { margin-right: 8px; }
    .totals { position: sticky; top: 84px; }
    .totals ul { list-style: none; margin: 0; padding: 0; font-size: 14px; }
    .totals li { display: flex; justify-content: space-between; gap: 10px; padding: 6px 0; border-bottom: 1px solid var(--rule-2); }
    .totals li span { color: var(--ink-2); display: flex; align-items: center; gap: 8px; }
    .totals li a { font-size: 13px; }
    .totals li b { font-weight: 500; }
    .totals li.out b::before { content: '−'; color: var(--ink-3); margin-right: 3px; }
    .totals i { width: 8px; height: 8px; border-radius: 50%; }
    .spare { position: relative; transition: background .3s, border-color .3s; margin: 14px 0 16px; padding: 14px; border: 1px solid rgba(255, 154, 46, .4); border-radius: 12px; background: var(--accent-wash); display: grid; }
    .spare span { color: var(--ink-2); font-size: 13px; }
    .spare b { font-size: 28px; font-weight: 600; letter-spacing: -0.03em; color: var(--gold-hi); }
    .spare small { color: var(--ink-2); font-size: 13px; }
    .spare.neg { border-color: var(--bad); background: var(--bad-wash); }
    .spare.neg span, .spare.neg b { color: var(--bad); }
    @media (max-width: 1000px) { .layout { grid-template-columns: 1fr; } .totals { position: static; order: -1; } }
    @media (max-width: 640px) { .ded { grid-template-columns: 1fr; } }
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

  readonly deductionFields: { key: keyof Deductions; label: string; help?: string }[] = [
    { key: 'taxes', label: 'Taxes' },
    { key: 'retirement', label: 'Retirement (yours)' },
    { key: 'benefits', label: 'Benefits' },
    { key: 'otherSsi', label: 'Other/SSI' },
    { key: 'match', label: 'Company match', help: 'Counts as retirement savings; does not reduce take-home.' },
  ];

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
