// Personal Finance Dashboard (tools/finance_dashboard.py and the pf_ui_* tabs).
import { Component, computed, inject, signal } from '@angular/core';
import { Donut, HBars, PairBars, Gauge, Segment, HBarItem } from '../components/charts';
import { EditTable, Metric } from '../components/edit-table';
import { SummaryPanel } from '../components/summary-panel';
import { money, money0f, num } from '../core/format';
import { Deductions, Row, TABLE_COLUMNS, TableKey } from '../core/models';
import { PfStore } from '../core/pf-store.service';
import { SupabaseService } from '../core/supabase.service';

type Tab = 'income' | 'expenses' | 'saving';
type Strategy = 'avalanche' | 'snowball';

@Component({
  selector: 'app-dashboard',
  imports: [EditTable, Metric, SummaryPanel, Donut, HBars, PairBars, Gauge],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class DashboardPage {
  readonly store = inject(PfStore);
  readonly sb = inject(SupabaseService);
  readonly m = this.store.metrics;
  readonly s = this.store.state;
  readonly cols = TABLE_COLUMNS;
  readonly tab = signal<Tab>('income');
  readonly strategy = signal<Strategy>('avalanche');
  readonly confirmReset = signal(false);
  money = money;
  money0f = money0f;

  readonly deductionFields: { key: keyof Deductions; label: string; help?: string }[] = [
    { key: 'taxes', label: 'Taxes' },
    { key: 'retirement', label: 'Retirement (employee)' },
    { key: 'benefits', label: 'Benefits' },
    { key: 'otherSsi', label: 'Other/SSI' },
    { key: 'match', label: 'Company match (optional)', help: 'Tracked as extra retirement; does not reduce take-home.' },
  ];

  rows(key: TableKey): Row[] {
    return this.s().tables[key] as unknown as Row[];
  }

  setRows(key: TableKey, rows: Row[]) {
    this.store.setTable(key, rows);
  }

  setDeduction(key: keyof Deductions, raw: string) {
    this.store.setDeduction(key, Math.max(0, num(raw)));
  }

  // ---- Emergency minimum "what this includes" ----
  readonly emergencyLists = computed(() => {
    const t = this.s().tables;
    const list = (rows: Row[], name: string, amount: string) => {
      const items = rows
        .map((r) => ({ name: String(r[name] || '').trim() || '(unnamed)', amount: num(r[amount]) }))
        .filter((i) => i.amount > 0)
        .sort((a, b) => b.amount - a.amount);
      return { items, total: items.reduce((s, i) => s + i.amount, 0) };
    };
    return [
      { title: 'Fixed bills', ...list(t.fixed_expenses as unknown as Row[], 'Expense', 'Monthly Amount') },
      { title: 'Essential expenses', ...list(t.essential_expenses as unknown as Row[], 'Expense', 'Monthly Amount') },
      { title: 'Minimum debt payments', ...list(t.debt_details as unknown as Row[], 'Debt', 'Monthly Payment') },
    ];
  });

  // ---- Visual overview ----
  readonly mix = computed<Segment[]>(() => {
    const m = this.m();
    return [
      { label: 'Living expenses', value: m.expensesTotal, color: 'var(--c-living)' },
      { label: 'Debt payments', value: m.totalMonthlyDebtPayments, color: 'var(--c-debt)' },
      { label: 'Saving', value: m.savingTotal, color: 'var(--c-saving)' },
      { label: 'Investing', value: m.investingCashflow, color: 'var(--c-investing)' },
      { label: 'Spare change', value: m.remaining, color: 'var(--c-remaining)' },
    ];
  });

  readonly topExpenses = computed<HBarItem[]>(() => {
    const t = this.s().tables;
    const byName = new Map<string, number>();
    for (const r of [...t.fixed_expenses, ...t.essential_expenses, ...t.nonessential_expenses]) {
      const name = String(r.Expense || '').trim() || '(unnamed)';
      byName.set(name, (byName.get(name) ?? 0) + num(r['Monthly Amount']));
    }
    return [...byName]
      .map(([label, value]) => ({ label, value }))
      .filter((i) => i.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  });

  readonly debtPairs = computed(() =>
    this.s()
      .tables.debt_details.filter((d) => num(d.Balance) > 0 || num(d['Monthly Payment']) > 0)
      .map((d) => ({ label: String(d.Debt || 'Debt'), a: num(d['Monthly Payment']), b: num(d.Balance) })),
  );

  // ---- Debt ----
  readonly payoffOrder = computed<HBarItem[]>(() => {
    const debts = this.s()
      .tables.debt_details.map((d) => ({ name: String(d.Debt || 'Debt'), bal: num(d.Balance), apr: num(d['APR %']) }))
      .filter((d) => d.bal > 0 || d.apr > 0);
    const sorted =
      this.strategy() === 'snowball'
        ? debts.sort((a, b) => a.bal - b.bal || b.apr - a.apr)
        : debts.sort((a, b) => b.apr - a.apr || a.bal - b.bal);
    return sorted.slice(0, 10).map((d) => ({ label: d.name, value: d.bal, note: `${d.apr.toFixed(1)}% APR` }));
  });

  readonly burden = computed(() => {
    const p = this.m().debtBurdenPct;
    if (p == null) return null;
    if (p < 10) return { cls: 'good', title: 'Light debt burden.', tip: 'Plenty of flexibility. Extra payments are optional but powerful.' };
    if (p < 20) return { cls: 'info', title: 'Manageable debt burden.', tip: 'Solid, but extra payments toward high-APR debt buy flexibility fast.' };
    if (p < 30) return { cls: 'warn', title: 'Heavy debt burden.', tip: 'Consider prioritizing the highest APR and trimming non-essentials temporarily.' };
    return { cls: 'bad', title: 'Very heavy debt burden.', tip: 'Focus on stabilizing cash flow and exploring payoff or consolidation options carefully.' };
  });

  readonly hasAnyDebt = computed(() => this.m().totalDebtBalance > 0 || this.m().totalMonthlyDebtPayments > 0);

  reset() {
    this.store.reset();
    this.confirmReset.set(false);
  }
}
