import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { clearLocal, readLocal, writeLocal } from './local';

const LOCAL_KEY = 'sparechange:mortgage';
const AUTOSAVE_MS = 1200;
import { isoDate, num, parseIsoDate } from './format';
import {
  buildAmortizationSchedule,
  ceilCents,
  MortgageInputError,
  MortgageResult,
  monthlyPayment,
  pmiDropRow,
} from './mortgage';
import { SaveStatus } from './pf-store.service';
import { SupabaseService } from './supabase.service';

export type PaymentMode = 'Calculate my payment (term-based)' | 'I know my monthly payment';

export interface MortgageInputs {
  startDate: string; // YYYY-MM-DD
  principal: number;
  homeValue: number;
  aprPct: number;
  mode: PaymentMode;
  termYears: number;
  paymentManual: number;
  extraMonthly: number;
  extraOneTime: number;
  taxes: number;
  insurance: number;
  pmi: number;
  hoa: number;
  scenarioName: string;
}

/** Shape stored in mtg_state.data by the Streamlit app. */
interface MtgPayload {
  scenario_name?: string;
  inputs?: Record<string, unknown>;
}

function firstOfThisMonth(): string {
  const d = new Date();
  return isoDate(new Date(d.getFullYear(), d.getMonth(), 1));
}

export function defaultMortgageInputs(): MortgageInputs {
  return {
    startDate: firstOfThisMonth(),
    principal: 422000,
    homeValue: 0,
    aprPct: 6.625,
    mode: 'Calculate my payment (term-based)',
    termYears: 30,
    paymentManual: 3400,
    extraMonthly: 0,
    extraOneTime: 0,
    taxes: 0,
    insurance: 0,
    pmi: 0,
    hoa: 0,
    scenarioName: 'My mortgage',
  };
}

export interface MortgageView {
  payment: number;
  result: MortgageResult;
  baseline: MortgageResult;
  interestSaved: number;
  monthsSaved: number;
  pmiDropDate: Date | null;
  housingWithPmi: number;
  housingWithoutPmi: number;
}

@Injectable({ providedIn: 'root' })
export class MortgageStore {
  private readonly sb = inject(SupabaseService);

  readonly inputs = signal<MortgageInputs>(defaultMortgageInputs());
  readonly saveStatus = signal<SaveStatus>({ kind: 'idle' });
  readonly loading = signal(false);
  private readonly savedSnap = signal(JSON.stringify(defaultMortgageInputs()));
  readonly dirty = computed(() => JSON.stringify(this.inputs()) !== this.savedSnap());
  private loadedFor: string | null = null;

  readonly payment = computed(() => {
    const i = this.inputs();
    return i.mode === 'Calculate my payment (term-based)'
      ? ceilCents(monthlyPayment(num(i.principal), num(i.aprPct), Math.trunc(num(i.termYears))))
      : num(i.paymentManual);
  });

  readonly view = computed<{ ok: MortgageView } | { error: string }>(() => {
    const i = this.inputs();
    const startDate = parseIsoDate(i.startDate) ?? parseIsoDate(firstOfThisMonth())!;
    const base = {
      principal: num(i.principal),
      aprPct: num(i.aprPct),
      monthlyPayment: this.payment(),
      startDate,
      maxMonths: 2000,
    };
    try {
      const result = buildAmortizationSchedule({ ...base, extraMonthly: num(i.extraMonthly), extraOneTime: num(i.extraOneTime) });
      const baseline = buildAmortizationSchedule(base);
      const pmi = num(i.pmi);
      const drop = pmi > 0 ? pmiDropRow(result.schedule, num(i.homeValue)) : null;
      const nonPi = num(i.taxes) + num(i.insurance) + num(i.hoa);
      return {
        ok: {
          payment: this.payment(),
          result,
          baseline,
          interestSaved: Math.max(0, baseline.totalInterest - result.totalInterest),
          monthsSaved: Math.max(0, baseline.months - result.months),
          pmiDropDate: drop?.date ?? null,
          housingWithPmi: this.payment() + nonPi + pmi,
          housingWithoutPmi: this.payment() + nonPi,
        },
      };
    } catch (e) {
      if (e instanceof MortgageInputError) return { error: e.message };
      throw e;
    }
  });

  constructor() {
    const local = readLocal<MortgageInputs>(LOCAL_KEY);
    if (local && typeof local === 'object') this.inputs.set({ ...defaultMortgageInputs(), ...local });

    effect(() => {
      const id = this.sb.user()?.id ?? null;
      if (!this.sb.ready()) return;
      if (id && id !== this.loadedFor) {
        this.loadedFor = id;
        void this.load(id);
      } else if (!id && this.loadedFor) {
        this.loadedFor = null;
        this.inputs.set(defaultMortgageInputs());
        this.savedSnap.set(JSON.stringify(this.inputs()));
        this.saveStatus.set({ kind: 'idle' });
        clearLocal(LOCAL_KEY);
      }
    });

    // Autosave: this browser for guests, the account (after a pause in typing) when logged in.
    effect((onCleanup) => {
      const inputs = this.inputs();
      if (!this.sb.ready() || this.loading()) return;
      if (!this.sb.user()) {
        const t = setTimeout(() => writeLocal(LOCAL_KEY, inputs), 300);
        onCleanup(() => clearTimeout(t));
        return;
      }
      if (this.saveStatus().kind === 'saving' || !this.dirty()) return;
      // After a failed save, wait longer before trying again so a bad connection isn't hammered.
      const t = setTimeout(() => void this.save(), this.saveStatus().kind === 'error' ? 10000 : AUTOSAVE_MS);
      onCleanup(() => clearTimeout(t));
    });
  }

  set<K extends keyof MortgageInputs>(key: K, value: MortgageInputs[K]) {
    this.inputs.update((i) => ({ ...i, [key]: value }));
  }

  private async load(userId: string) {
    this.loading.set(true);
    try {
      const saved = await this.sb.loadState<MtgPayload>('mtg_state', userId);
      clearLocal(LOCAL_KEY);
      // No saved mortgage yet: keep what they entered as a guest; autosave stores it.
      if (!saved?.inputs) return;
      const s = saved.inputs;
      const d = defaultMortgageInputs();
      const mode = s['mode'] === 'I know my monthly payment' ? 'I know my monthly payment' : d.mode;
      this.inputs.set({
        startDate: parseIsoDate(String(s['start_date'] ?? '')) ? String(s['start_date']).slice(0, 10) : d.startDate,
        principal: num(s['principal']),
        homeValue: num(s['home_value']),
        aprPct: num(s['apr_pct']),
        mode,
        termYears: Math.trunc(num(s['term_years'])) || 30,
        paymentManual: num(s['payment_manual']),
        extraMonthly: num(s['extra_monthly']),
        extraOneTime: num(s['extra_one_time']),
        taxes: num(s['taxes']),
        insurance: num(s['insurance']),
        pmi: num(s['pmi']),
        hoa: num(s['hoa']),
        scenarioName: saved.scenario_name || d.scenarioName,
      });
      this.savedSnap.set(JSON.stringify(this.inputs()));
    } catch (e) {
      console.error('Could not load saved mortgage', e);
    } finally {
      this.loading.set(false);
    }
  }

  async save(): Promise<void> {
    const id = this.sb.user()?.id;
    const v = this.view();
    if (!id) return;
    const i = this.inputs();
    const ok = 'ok' in v ? v.ok : null;
    this.saveStatus.set({ kind: 'saving' });
    try {
      await this.sb.saveState('mtg_state', id, {
        scenario_name: i.scenarioName || 'My mortgage',
        saved_at: isoDate(new Date()),
        inputs: {
          start_date: i.startDate,
          principal: num(i.principal),
          home_value: num(i.homeValue),
          apr_pct: num(i.aprPct),
          mode: i.mode,
          term_years: Math.trunc(num(i.termYears)) || 30,
          payment_manual: num(i.paymentManual),
          extra_monthly: num(i.extraMonthly),
          extra_one_time: num(i.extraOneTime),
          taxes: num(i.taxes),
          insurance: num(i.insurance),
          pmi: num(i.pmi),
          hoa: num(i.hoa),
        },
        summary: ok && {
          payoff_date: ok.result.payoffDate ? isoDate(ok.result.payoffDate) : null,
          months: ok.result.months,
          total_interest: ok.result.totalInterest,
          total_paid: ok.result.totalPaid,
          baseline_months: ok.baseline.months,
          baseline_interest: ok.baseline.totalInterest,
          interest_saved: ok.interestSaved,
          months_saved: ok.monthsSaved,
          pmi_drop_date: ok.pmiDropDate ? isoDate(ok.pmiDropDate) : null,
          housing_with_pmi: ok.housingWithPmi,
          housing_without_pmi: ok.housingWithoutPmi,
        },
      });
      this.savedSnap.set(JSON.stringify(i));
      this.saveStatus.set({ kind: 'saved', message: 'Mortgage saved to your account.' });
    } catch (e) {
      this.saveStatus.set({ kind: 'error', message: `Save failed: ${(e as Error).message}` });
    }
  }
}
