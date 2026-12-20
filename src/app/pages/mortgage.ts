// Mortgage Payoff Calculator (tools/mortgage_payoff.py).
import { Component, computed, inject, signal } from '@angular/core';
import { LineChart, LineSeries } from '../components/charts';
import { Metric } from '../components/edit-table';
import { money, monthYearLong, monthYearShort, num } from '../core/format';
import { MortgageInputs, MortgageStore, PaymentMode } from '../core/mortgage-store.service';
import { SupabaseService } from '../core/supabase.service';

type NumKey = { [K in keyof MortgageInputs]: MortgageInputs[K] extends number ? K : never }[keyof MortgageInputs];

@Component({
  selector: 'app-mortgage',
  imports: [Metric, LineChart],
  templateUrl: './mortgage.html',
  styleUrl: './mortgage.scss',
})
export class MortgagePage {
  readonly store = inject(MortgageStore);
  readonly sb = inject(SupabaseService);
  readonly i = this.store.inputs;
  readonly v = this.store.view;
  readonly showSchedule = signal(false);
  money = money;
  short = monthYearShort;
  long = monthYearLong;

  readonly modes: PaymentMode[] = ['Calculate my payment (term-based)', 'I know my monthly payment'];

  readonly ok = computed(() => {
    const v = this.v();
    return 'ok' in v ? v.ok : null;
  });
  readonly error = computed(() => {
    const v = this.v();
    return 'error' in v ? v.error : null;
  });

  readonly series = computed<LineSeries[]>(() => {
    const ok = this.ok();
    if (!ok || !ok.result.schedule.length) return [];
    const out: LineSeries[] = [
      { name: 'Original balance (no extra)', color: 'var(--c-balance)', dashed: true, points: ok.baseline.schedule.map((r) => ({ date: r.date, value: r.ending })) },
    ];
    if (ok.monthsSaved > 0 || ok.interestSaved > 0) {
      out.push({ name: 'With extra payments', color: 'var(--c-investing)', points: ok.result.schedule.map((r) => ({ date: r.date, value: r.ending })) });
    }
    return out;
  });

  setNum(key: NumKey, raw: string) {
    this.store.set(key, Math.max(0, num(raw)));
  }
}
