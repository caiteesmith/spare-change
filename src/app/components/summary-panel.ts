// Right-hand panel of the dashboard (tools/pf_ui_summary.py).
import { Component, computed, inject } from '@angular/core';
import { money, money0f, pct } from '../core/format';
import { PfStore } from '../core/pf-store.service';
import { Segment, StackBar } from './charts';
import { Metric } from './edit-table';

@Component({
  selector: 'app-summary-panel',
  imports: [StackBar, Metric],
  template: `
    @if (store.isEmpty()) {
      <div class="card welcome">
        <h3>Welcome</h3>
        <p class="muted small">
          A spreadsheet-style dashboard for your monthly cash flow and net worth. Enter your numbers and the tool does the math as you type.
        </p>
        <p class="eyebrow">Start here</p>
        <ol>
          <li><b>Income:</b> your real monthly take-home pay (or gross, if you turn on the paycheck breakdown).</li>
          <li><b>Fixed bills:</b> housing, car payment, insurance, phone, internet.</li>
          <li><b>Essentials:</b> groceries, utilities, healthcare, transit, childcare.</li>
          <li><b>Non-essentials:</b> dining out, subscriptions, entertainment, shopping.</li>
          <li><b>Saving/Investing:</b> what you <i>actually</i> contribute each month.</li>
          <li><b>Debt &amp; Net Worth:</b> optional, but it makes the picture much clearer.</li>
        </ol>
        <p class="eyebrow">Tiny tips that keep this accurate</p>
        <ul class="plain small">
          <li>Use real numbers, not guesses. Pull from the last 1-2 months of statements.</li>
          <li>Convert to monthly amounts (an annual bill ÷ 12).</li>
          <li>Want to keep your numbers? Log in and use <b>Save my data</b> at the bottom of the page.</li>
        </ul>
      </div>
    } @else {
      <div class="card">
        <h3>This Month at a Glance</h3>
        <app-stack-bar [segments]="glance()" />
      </div>

      <div class="card">
        @if (s().useBreakdown) {
          <p class="eyebrow">Net &amp; Gross Income</p>
          <div class="metrics two">
            <app-metric label="Net income (after deductions)" [value]="money(m().netIncome)" />
            <app-metric label="Gross income" [value]="money(m().totalIncome)" />
          </div>
          <p class="muted small hint">Gross is what you entered under Income. Net subtracts the monthly deductions from the paycheck breakdown.</p>
        } @else {
          <p class="eyebrow">Net Income</p>
          <app-metric label="Monthly income" [value]="money(m().netIncome)" />
          <p class="muted small hint">The paycheck breakdown is off, so this is treated as net income. If you entered gross pay, turn it on to calculate net.</p>
        }
      </div>

      <div class="card">
        <p class="eyebrow">Expenses, Debt, Investments, &amp; Savings</p>
        <div class="metrics two sm">
          <app-metric label="Living expenses" [value]="money(m().expensesTotal)" />
          <app-metric label="Debt payments" [value]="money(m().totalMonthlyDebtPayments)" />
          <app-metric label="Saving" [value]="money(m().savingTotal)" />
          <app-metric label="Investing" [value]="money(m().investingDisplay)"
            help="Includes employee retirement and company match from the paycheck breakdown." />
          <app-metric label="Total expenses" [value]="money(m().totalOutflow)" />
          <app-metric label="Gross income invested" [value]="pct(m().investingRateOfGross)" help="Investing divided by total pre-tax income." />
        </div>
      </div>

      <div class="card">
        <p class="eyebrow">Remaining (after expenses, saving &amp; investing)</p>
        <div class="metrics two sm">
          <app-metric label="Monthly" [value]="money(m().remaining)" [negative]="m().remaining < 0" />
          <app-metric label="Biweekly" [value]="money(m().remaining / (4.33 / 2))" [negative]="m().remaining < 0" />
          <app-metric label="Weekly" [value]="money(m().remaining / 4.33)" [negative]="m().remaining < 0" />
          <app-metric label="Daily" [value]="money(m().remaining / 30.4)" [negative]="m().remaining < 0" />
        </div>
      </div>

      <details class="x">
        <summary>How you're doing</summary>
        <div class="body">
          @switch (buffer().level) {
            @case ('over') {
              <div class="note bad">
                <p>You're over-allocated by <b>{{ money(-m().remaining) }}</b> this month. No shame, it just means something needs to give (even temporarily).</p>
                <ul>
                  <li>Trim <b>non-essentials</b> first (subscriptions, dining out, random spending)</li>
                  <li>Or lower saving/investing for a month while you stabilize</li>
                  <li>If debt is heavy, put extra money toward the highest-interest balance</li>
                </ul>
              </div>
            }
            @case ('tight') {
              <div class="note warn">
                <p>You've got <b>{{ money(buffer().amount) }}</b> left unallocated. That's a tight buffer; doable, but stressful when life happens.</p>
                <p>If it feels tight, aim for a buffer closer to <b>$200-$500</b>.</p>
              </div>
            }
            @case ('ok') {
              <div class="note good">
                <p>You've got <b>{{ money(buffer().amount) }}</b> left unallocated. That gives you real breathing room.</p>
                <p>Great range for stability and flexibility. You can decide later whether to save it, invest it, or use it intentionally.</p>
              </div>
            }
            @default {
              <div class="note good">
                <p>You've got <b>{{ money(buffer().amount) }}</b> left unallocated. That's a comfortable margin to work with. You could:</p>
                <ul>
                  <li>Build your emergency fund faster</li>
                  <li>Invest more</li>
                  <li>Pay down debt faster</li>
                  <li>Set aside guilt-free fun money</li>
                  <li>Or keep it as buffer while you watch patterns for a few months</li>
                </ul>
              </div>
            }
          }
        </div>
      </details>

      <div class="card">
        <p class="eyebrow">Spending &amp; Saving Split</p>
        <div class="split" role="img" [attr.aria-label]="'Needs ' + pct(m().needsPct) + ', wants ' + pct(m().wantsPct) + ', save and invest ' + pct(m().saveInvestPct)">
          @for (p of split(); track p.label) {
            <span [style.flex-grow]="p.value" [style.background]="p.color" [title]="p.label + ' ' + pct(p.value)"></span>
          }
        </div>
        <div class="metrics sm four">
          <app-metric label="Needs" [value]="pct(m().needsPct)" help="Housing + essentials + minimum debt." />
          <app-metric label="Wants" [value]="pct(m().wantsPct)" help="Non-essential spending (subscriptions, dining, shopping, etc.)." />
          <app-metric label="Save & invest" [value]="pct(m().saveInvestPct)" help="Savings + investing contributions." />
          <app-metric label="Unallocated" [value]="pct(m().unallocatedPct)" help="Not assigned yet (often buffer/flex)." />
        </div>
        <p class="muted small hint">Rule of thumb: about 50% needs, 30% wants, 20% save &amp; invest. Unallocated is normal and often intentional.</p>
      </div>

      <div class="card">
        <p class="eyebrow">Net Worth &amp; Liabilities</p>
        <div class="metrics sm">
          <app-metric label="Total assets" [value]="money0f(m().totalAssets)" />
          <app-metric label="Total liabilities" [value]="money0f(m().totalLiabilities)" />
          <app-metric label="Net worth" [value]="money0f(m().netWorth)" [negative]="m().netWorth < 0" />
        </div>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .card { margin-bottom: 14px; }
    details.x { margin-bottom: 14px; }
    .welcome ol { padding-left: 20px; margin: 0 0 14px; font-size: 14px; }
    .welcome li { margin: 4px 0; }
    .hint { margin: 10px 0 0; }
    .split { display: flex; height: 10px; border-radius: 5px; overflow: hidden; background: var(--rule-2); margin-bottom: 14px; }
    .split span { flex-basis: 0; }
    .four { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  `,
})
export class SummaryPanel {
  readonly store = inject(PfStore);
  readonly m = this.store.metrics;
  readonly s = this.store.state;
  money = money;
  money0f = money0f;
  pct = pct;

  readonly glance = computed<Segment[]>(() => {
    const m = this.m();
    const segs: Segment[] = [
      { label: 'Living expenses', value: m.expensesTotal, color: 'var(--c-living)' },
      { label: 'Debt payments', value: m.totalMonthlyDebtPayments, color: 'var(--c-debt)' },
      { label: 'Saving', value: m.savingTotal, color: 'var(--c-saving)' },
      { label: 'Investing', value: m.investingCashflow, color: 'var(--c-investing)' },
      { label: 'Remaining', value: Math.max(m.remaining, 0), color: 'var(--c-remaining)' },
    ];
    if (m.remaining < 0) segs.push({ label: 'Over budget', value: -m.remaining, color: 'var(--c-over)' });
    return segs;
  });

  readonly split = computed(() => {
    const m = this.m();
    return [
      { label: 'Needs', value: m.needsPct ?? 0, color: 'var(--c-living)' },
      { label: 'Wants', value: m.wantsPct ?? 0, color: 'var(--c-debt)' },
      { label: 'Save & invest', value: m.saveInvestPct ?? 0, color: 'var(--c-investing)' },
      { label: 'Unallocated', value: m.unallocatedPct ?? 0, color: 'var(--c-remaining)' },
    ].filter((p) => p.value > 0);
  });

  readonly buffer = computed(() => {
    const r = this.m().remaining;
    const amount = Math.max(r, 0);
    const level = r < 0 ? 'over' : amount < 200 ? 'tight' : amount < 700 ? 'ok' : 'comfortable';
    return { level, amount };
  });
}
