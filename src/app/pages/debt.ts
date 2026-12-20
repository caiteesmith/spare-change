// Consumer debt: balances, payoff estimates, burden and payoff order.
import { Component, computed, inject, signal } from '@angular/core';
import { Gauge, HBarItem, HBars } from '../components/charts';
import { EditTable, Metric } from '../components/edit-table';
import { money, num } from '../core/format';
import { Row, TABLE_COLUMNS } from '../core/models';
import { PfStore } from '../core/pf-store.service';

@Component({
  selector: 'app-debt',
  imports: [EditTable, Metric, Gauge, HBars],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>Debt</h1>
          <div class="deco-rule"></div>
          <p>Cards, car loans, student loans and the like. Minimum payments here count toward your monthly budget. Put your mortgage in the Mortgage tab instead.</p>
        </div>
      </header>

      <section class="card">
        <app-edit-table caption="Debts" [columns]="cols.debt_details" [rows]="rows()" totalKey="Balance" (rowsChange)="store.setTable('debt_details', $event)" />
      </section>

      <div class="cols c3 below">
        <section class="card">
          <h3>Payoff timeline</h3>
          @if (m().totalDebtBalance <= 0 || m().totalMonthlyDebtPayments <= 0) {
            <p class="small muted">Add balances and monthly payments to see when each debt will be gone.</p>
          } @else {
            @if (m().debtHasNonAmortizing) {
              <p class="note bad small">At least one payment is less than the interest it collects, so that balance keeps growing.</p>
            } @else if (m().debtOverallMonths != null && m().debtOverallPayoffDate) {
              <p>Debt-free around <b class="hi">{{ m().debtOverallPayoffDate }}</b>
                <span class="muted"> (about {{ (m().debtOverallMonths! / 12).toFixed(1) }} years)</span>, with roughly
                <b>{{ money(m().debtOverallInterest) }}</b> of interest still to pay.</p>
              <p class="small muted">Assumes payments and rates stay the same.</p>
            }
            <ul class="payoffs">
              @for (r of m().debtPayoffRows; track $index) {
                <li>
                  <b>{{ r.debt }}</b>
                  @switch (r.status) {
                    @case ('paid_off') { <span>{{ r.payoffDate }} <span class="muted">({{ r.months }} mo)</span></span> }
                    @case ('non_amortizing') {
                      <span class="bad">Never, at this payment</span>
                      <small>Interest is about {{ money(r.monthlyInterest) }} a month; pay more than {{ money(r.minPaymentToAmortize) }} to start shrinking it.</small>
                    }
                    @case ('no_payment') { <span class="bad">No payment entered</span><small>About {{ money(r.monthlyInterest) }} of interest a month.</small> }
                    @default { <span class="bad">Over 50 years</span><small>Try a bigger payment.</small> }
                  }
                </li>
              }
            </ul>
          }
        </section>

        <section class="card">
          <h3>Debt burden</h3>
          <p class="small muted">Share of take-home pay going to minimum payments. Under 15% is light, 15 to 30% moderate, over 30% heavy.</p>
          <app-gauge [value]="m().debtBurdenPct ?? 0" />
          @if (m().totalDebtBalance <= 0) {
            <p class="note good small">No consumer debt. Put that money toward your emergency fund, retirement, or long-term goals.</p>
          } @else if (burden(); as b) {
            <p class="note small" [class]="b.cls">{{ b.text }}</p>
          } @else {
            <p class="small muted">Add your income on the Budget page to see this.</p>
          }
          <div class="metrics two sm mt">
            <app-metric label="Minimum payments" [value]="money(m().totalMonthlyDebtPayments)" />
            <app-metric label="Total owed" [value]="money(m().totalDebtBalance)" />
          </div>
        </section>

        <section class="card">
          <h3>What to pay off first</h3>
          <p class="small muted">Put any extra money toward the top of this list.</p>
          <div class="seg-ctl" role="radiogroup" aria-label="Payoff strategy">
            <button role="radio" [class.on]="strategy() === 'avalanche'" [attr.aria-checked]="strategy() === 'avalanche'" (click)="strategy.set('avalanche')">Highest rate</button>
            <button role="radio" [class.on]="strategy() === 'snowball'" [attr.aria-checked]="strategy() === 'snowball'" (click)="strategy.set('snowball')">Smallest balance</button>
          </div>
          <p class="small muted why">
            {{ strategy() === 'avalanche' ? 'Avalanche: saves the most interest.' : 'Snowball: quick wins that keep you going.' }}
          </p>
          <app-hbars [items]="order()" [numbered]="true" color="var(--c-debt)" empty="Add debts with a balance or rate to rank them." />
        </section>
      </div>
    </div>
  `,
  styles: `
    .below { margin-top: 18px; }
    .below .card + .card { margin-top: 0; }
    .hi { color: var(--brass-hi); font-weight: 500; }
    .payoffs { list-style: none; margin: 12px 0 0; padding: 0; font-size: 15px; }
    .payoffs li { display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; padding: 7px 0; border-top: 1px solid var(--rule-2); }
    .payoffs b { font-weight: 500; }
    .payoffs small { grid-column: 1 / -1; color: var(--ink-3); font-size: 13px; }
    .bad { color: var(--bad); }
    .mt { margin-top: 16px; }
    .why { margin: 8px 0 12px; }
  `,
})
export class DebtPage {
  readonly store = inject(PfStore);
  readonly m = this.store.metrics;
  readonly cols = TABLE_COLUMNS;
  readonly strategy = signal<'avalanche' | 'snowball'>('avalanche');
  money = money;

  readonly rows = computed(() => this.store.state().tables.debt_details as unknown as Row[]);

  readonly order = computed<HBarItem[]>(() => {
    const debts = this.store
      .state()
      .tables.debt_details.map((d) => ({ name: String(d.Debt || 'Debt'), bal: num(d.Balance), apr: num(d['APR %']) }))
      .filter((d) => d.bal > 0 || d.apr > 0);
    const sorted =
      this.strategy() === 'snowball'
        ? debts.sort((a, b) => a.bal - b.bal || b.apr - a.apr)
        : debts.sort((a, b) => b.apr - a.apr || a.bal - b.bal);
    return sorted.slice(0, 10).map((d) => ({ label: d.name, value: d.bal, note: `${d.apr.toFixed(1)}%` }));
  });

  readonly burden = computed(() => {
    const p = this.m().debtBurdenPct;
    if (p == null) return null;
    const share = `${p.toFixed(1)}% of take-home pay goes to minimum payments.`;
    if (p < 10) return { cls: 'good', text: `Light. ${share} Extra payments are optional but powerful.` };
    if (p < 20) return { cls: 'info', text: `Manageable. ${share} Extra toward the highest rate buys flexibility fast.` };
    if (p < 30) return { cls: 'warn', text: `Heavy. ${share} Prioritize the highest rate and trim non-essentials for a while.` };
    return { cls: 'bad', text: `Very heavy. ${share} Steady your cash flow first, then look carefully at payoff or consolidation options.` };
  });
}
