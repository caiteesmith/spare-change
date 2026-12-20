// The whole month on one screen. Read-only; every panel links to where its numbers are edited.
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChangeJar, JarLayer } from '../components/change-jar';
import { Num } from '../components/num';
import { Donut, HBarItem, HBars, Segment } from '../components/charts';
import { money, money0f, num, pct } from '../core/format';
import { PfStore } from '../core/pf-store.service';

@Component({
  selector: 'app-overview',
  imports: [RouterLink, ChangeJar, Donut, HBars, Num],
  templateUrl: './overview.html',
  styleUrl: './overview.scss',
})
export class OverviewPage {
  readonly store = inject(PfStore);
  readonly m = this.store.metrics;
  money = money;
  money0f = money0f;
  pct = pct;

  readonly month = computed(() => this.store.state().monthLabel);

  readonly jarLayers = computed<JarLayer[]>(() => {
    const m = this.m();
    return [
      { label: 'Living expenses', value: m.expensesTotal, color: 'var(--c-living)' },
      { label: 'Debt payments', value: m.totalMonthlyDebtPayments, color: 'var(--c-debt)' },
      { label: 'Saving', value: m.savingTotal, color: 'var(--c-saving)' },
      { label: 'Investing', value: m.investingCashflow, color: 'var(--c-investing)' },
    ];
  });

  readonly verdict = computed(() => {
    const r = this.m().remaining;
    if (r < 0) return { cls: 'bad', text: `You're ${money(-r)} short this month. Trim non-essentials first, or ease off saving for a month while things settle.` };
    if (r < 200) return { cls: 'warn', text: `Only ${money(r)} of wiggle room. Doable, but tight when life happens; $200 to $500 is a calmer cushion.` };
    if (r < 700) return { cls: 'good', text: `${money(r)} of breathing room. Save it, invest it, or spend it on purpose.` };
    return { cls: 'good', text: `${money(r)} to play with. Grow the emergency fund, pay debt down faster, or keep some guilt-free fun money.` };
  });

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
    const t = this.store.state().tables;
    const byName = new Map<string, number>();
    for (const r of [...t.fixed_expenses, ...t.essential_expenses, ...t.nonessential_expenses]) {
      const name = String(r.Expense || '').trim() || '(unnamed)';
      byName.set(name, (byName.get(name) ?? 0) + num(r['Monthly Amount']));
    }
    return [...byName].map(([label, value]) => ({ label, value })).filter((i) => i.value > 0).sort((a, b) => b.value - a.value).slice(0, 6);
  });

  readonly split = computed(() => {
    const m = this.m();
    return [
      { label: 'Needs', hint: 'bills, essentials, minimum debt', value: m.needsPct, target: 50, color: 'var(--c-living)' },
      { label: 'Wants', hint: 'non-essentials', value: m.wantsPct, target: 30, color: 'var(--c-debt)' },
      { label: 'Save and invest', hint: 'savings and investing', value: m.saveInvestPct, target: 20, color: 'var(--c-saving)' },
    ];
  });

  readonly nextDebt = computed(() => {
    const rows = this.m().debtPayoffRows.filter((r) => r.status === 'paid_off' && r.months);
    return rows.sort((a, b) => (a.months ?? 0) - (b.months ?? 0))[0] ?? null;
  });

  readonly highestApr = computed(() => [...this.m().debtPayoffRows].sort((a, b) => b.aprPct - a.aprPct)[0] ?? null);

  readonly worth = computed(() => {
    const m = this.m();
    const max = Math.max(1, m.totalAssets, m.totalLiabilities);
    return { a: (m.totalAssets / max) * 100, l: (m.totalLiabilities / max) * 100 };
  });

  readonly burdenCls = computed(() => {
    const p = this.m().debtBurdenPct;
    return p == null ? '' : p < 15 ? 'good' : p < 30 ? 'warn' : 'bad';
  });
}
