// The whole month on one screen. Read-only; every panel links to where its numbers are edited.
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ChangeJar, JarLayer } from '../components/change-jar';
import { Num } from '../components/num';
import { Donut, HBarItem, HBars, Segment } from '../components/charts';
import { money, money0f, num, pct } from '../core/format';
import { PfStore } from '../core/pf-store.service';
import { NAME_MAX, ProfileService, withName } from '../core/profile.service';
import { SupabaseService } from '../core/supabase.service';
import { monthLabel } from '../core/models';

@Component({
  selector: 'app-overview',
  imports: [RouterLink, FormsModule, ChangeJar, Donut, HBars, Num],
  templateUrl: './overview.html',
  styleUrl: './overview.scss',
})
export class OverviewPage {
  readonly store = inject(PfStore);
  readonly m = this.store.metrics;
  money = money;
  money0f = money0f;
  pct = pct;

  readonly month = monthLabel();
  readonly sb = inject(SupabaseService);
  readonly profile = inject(ProfileService);
  readonly nameMax = NAME_MAX;
  readonly editingName = signal(false);
  readonly nameError = signal('');
  nameDraft = '';

  readonly greeting = computed(() => {
    const h = new Date().getHours();
    const part = h < 5 ? 'Hi' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    return withName(part, this.profile.name(), '');
  });

  editName() {
    this.nameDraft = this.profile.name();
    this.nameError.set('');
    this.editingName.set(true);
  }

  async saveName() {
    try {
      await this.profile.setName(this.nameDraft);
      this.editingName.set(false);
    } catch {
      this.nameError.set("Couldn't save your name. Try again.");
    }
  }
  readonly lastSaved = computed(() => {
    const at = this.store.state().savedAt;
    if (!at) return null;
    const d = new Date(at);
    if (isNaN(d.getTime())) return null;
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: sameYear ? undefined : 'numeric', hour: 'numeric', minute: '2-digit' });
  });

  readonly jarLayers = computed<JarLayer[]>(() => {
    const m = this.m();
    return [
      { label: 'Fixed bills', value: m.fixedTotal, color: 'var(--c-fixed)' },
      { label: 'Essentials', value: m.essentialTotal, color: 'var(--c-essentials)' },
      { label: 'Fun stuff', value: m.nonessentialTotal, color: 'var(--c-fun)' },
      { label: 'Debt payments', value: m.totalMonthlyDebtPayments, color: 'var(--c-debt)' },
      { label: 'Saving', value: m.savingTotal, color: 'var(--c-saving)' },
      { label: 'Investing', value: m.investingCashflow, color: 'var(--c-investing)' },
    ];
  });

  readonly verdict = computed(() => {
    const r = this.m().remaining;
    const name = this.profile.name();
    if (r >= 700) return { cls: 'good', text: `${withName('Good job', name, '!')} ${money(r)} to play with. Grow the emergency fund, pay debt down faster, or keep some guilt-free fun money.` };
    if (r < 0) return { cls: 'bad', text: `You're ${money(-r)} short this month. Trim non-essentials first, or ease off saving for a month while things settle.` };
    if (r < 200) return { cls: 'warn', text: `Only ${money(r)} of wiggle room. Doable, but tight when life happens; $200 to $500 is a calmer cushion.` };
    if (r < 700) return { cls: 'good', text: `${withName('Nice work', name, '!')} ${money(r)} of breathing room. Save it, invest it, or spend it on purpose.` };
    return { cls: 'good', text: `${money(r)} to play with. Grow the emergency fund, pay debt down faster, or keep some guilt-free fun money.` };
  });

  readonly mix = computed<Segment[]>(() => {
    const m = this.m();
    return [
      { label: 'Fixed bills', value: m.fixedTotal, color: 'var(--c-fixed)' },
      { label: 'Essentials', value: m.essentialTotal, color: 'var(--c-essentials)' },
      { label: 'Fun stuff', value: m.nonessentialTotal, color: 'var(--c-fun)' },
      { label: 'Debt payments', value: m.totalMonthlyDebtPayments, color: 'var(--c-debt)' },
      { label: 'Saving', value: m.savingTotal, color: 'var(--c-saving)' },
      { label: 'Investing', value: m.investingCashflow, color: 'var(--c-investing)' },
      { label: 'Spare change', value: m.remaining, color: 'var(--c-remaining)' },
    ];
  });

  readonly topExpenses = computed<HBarItem[]>(() => {
    const t = this.store.state().tables;
    const groups: [typeof t.fixed_expenses, string][] = [
      [t.fixed_expenses, 'var(--c-fixed)'],
      [t.essential_expenses, 'var(--c-essentials)'],
      [t.nonessential_expenses, 'var(--c-fun)'],
    ];
    const byName = new Map<string, { value: number; color: string }>();
    for (const [rows, color] of groups) {
      for (const r of rows) {
        const name = String(r.Expense || '').trim() || '(unnamed)';
        const prev = byName.get(name);
        byName.set(name, { value: (prev?.value ?? 0) + num(r['Monthly Amount']), color: prev?.color ?? color });
      }
    }
    return [...byName].map(([label, v]) => ({ label, ...v })).filter((i) => i.value > 0).sort((a, b) => b.value - a.value).slice(0, 6);
  });

  readonly split = computed(() => {
    const m = this.m();
    return [
      { label: 'Needs', hint: 'bills, essentials, minimum debt', value: m.needsPct, target: 50, color: 'var(--c-fixed)' },
      { label: 'Wants', hint: 'fun stuff', value: m.wantsPct, target: 30, color: 'var(--c-fun)' },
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
