import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { num } from './format';
import { clearLocal, readLocal, writeLocal } from './local';
import { PfStore, SaveStatus } from './pf-store.service';
import { projectRetirement, RetirementInputError, RetirementInputs, RetirementResult } from './retirement';
import { SupabaseService } from './supabase.service';

const LOCAL_KEY = 'sparechange:retirement';
const AUTOSAVE_MS = 1200;

export interface RetirementState extends RetirementInputs {
  /** Set once the plan has been filled from the budget, so later budget edits don't overwrite it. */
  fromBudget: boolean;
}

export function defaultRetirementState(): RetirementState {
  return {
    currentAge: 35,
    retireAge: 67,
    planToAge: 95,
    currentBalance: 0,
    monthlyContribution: 0,
    employerMatch: 0,
    contributionGrowthPct: 3,
    returnPct: 7,
    retiredReturnPct: 5,
    inflationPct: 3,
    currentIncome: 0,
    replacementPct: 100,
    withdrawalTaxPct: 10,
    socialSecurity: 0,
    socialSecurityAge: 67,
    otherIncome: 0,
    fromBudget: false,
  };
}

export interface BudgetFigures {
  contribution: number;
  match: number;
  balance: number;
  income: number;
}

const isCollege = (name: string) => /529|college/i.test(name);
const isRetirementAsset = (name: string) => /retire|401|403|ira|brokerage|457|tsp/i.test(name);

@Injectable({ providedIn: 'root' })
export class RetirementStore {
  private readonly sb = inject(SupabaseService);
  private readonly pf = inject(PfStore);

  readonly state = signal<RetirementState>(defaultRetirementState());
  readonly saveStatus = signal<SaveStatus>({ kind: 'idle' });
  readonly loading = signal(false);
  private readonly savedSnap = signal(JSON.stringify(defaultRetirementState()));
  readonly dirty = computed(() => JSON.stringify(this.state()) !== this.savedSnap());
  private loadedFor: string | null = null;

  /** What the budget says about retirement saving, for prefilling and the "use budget" button. */
  readonly budget = computed<BudgetFigures>(() => {
    const s = this.pf.state();
    const t = s.tables;
    const investing = t.investing.filter((r) => !isCollege(String(r.Bucket ?? ''))).reduce((a, r) => a + num(r['Monthly Amount']), 0);
    const paycheck = s.useBreakdown ? num(s.deductions.retirement) : 0;
    return {
      contribution: investing + paycheck,
      match: s.useBreakdown ? num(s.deductions.match) : 0,
      balance: t.assets.filter((r) => isRetirementAsset(String(r.Asset ?? ''))).reduce((a, r) => a + num(r.Value), 0),
      income: this.pf.metrics().netIncome,
    };
  });

  readonly view = computed<{ ok: RetirementResult } | { error: string }>(() => {
    try {
      return { ok: projectRetirement(this.state()) };
    } catch (e) {
      if (e instanceof RetirementInputError) return { error: e.message };
      throw e;
    }
  });

  constructor() {
    const local = readLocal<Partial<RetirementState>>(LOCAL_KEY);
    if (local && typeof local === 'object') this.state.set(clean(local));

    effect(() => {
      const id = this.sb.user()?.id ?? null;
      if (!this.sb.ready()) return;
      if (id && id !== this.loadedFor) {
        this.loadedFor = id;
        void this.load(id);
      } else if (!id && this.loadedFor) {
        this.loadedFor = null;
        this.state.set(defaultRetirementState());
        this.savedSnap.set(JSON.stringify(this.state()));
        this.saveStatus.set({ kind: 'idle' });
        clearLocal(LOCAL_KEY);
      }
    });

    // Fill from the budget once, the first time there is a budget to use.
    effect(() => {
      if (!this.sb.ready() || this.loading() || this.pf.loading() || this.state().fromBudget || this.pf.isEmpty()) return;
      this.useBudget();
    });

    // Autosave: this browser for guests, the account (after a pause in typing) when logged in.
    effect((onCleanup) => {
      const state = this.state();
      if (!this.sb.ready() || this.loading()) return;
      if (!this.sb.user()) {
        const t = setTimeout(() => writeLocal(LOCAL_KEY, state), 300);
        onCleanup(() => clearTimeout(t));
        return;
      }
      if (this.saveStatus().kind === 'saving' || !this.dirty()) return;
      const t = setTimeout(() => void this.save(), this.saveStatus().kind === 'error' ? 10000 : AUTOSAVE_MS);
      onCleanup(() => clearTimeout(t));
    });
  }

  set<K extends keyof RetirementState>(key: K, value: RetirementState[K]) {
    this.state.update((s) => ({ ...s, [key]: value }));
  }

  useBudget() {
    const b = this.budget();
    this.state.update((s) => ({
      ...s,
      monthlyContribution: Math.round(b.contribution),
      employerMatch: Math.round(b.match),
      currentBalance: Math.round(b.balance),
      currentIncome: Math.round(b.income),
      fromBudget: true,
    }));
  }

  private async load(userId: string) {
    this.loading.set(true);
    try {
      const saved = await this.sb.loadState<{ inputs?: Partial<RetirementState> }>('ret_state', userId);
      clearLocal(LOCAL_KEY);
      // No saved plan yet: keep what they entered as a guest; autosave stores it.
      if (!saved?.inputs) return;
      this.state.set(clean(saved.inputs));
      this.savedSnap.set(JSON.stringify(this.state()));
    } catch (e) {
      console.error('Could not load saved retirement plan', e);
    } finally {
      this.loading.set(false);
    }
  }

  async save(): Promise<void> {
    const id = this.sb.user()?.id;
    if (!id) return;
    const s = this.state();
    this.saveStatus.set({ kind: 'saving' });
    try {
      await this.sb.saveState('ret_state', id, { saved_at: new Date().toISOString(), inputs: s });
      this.savedSnap.set(JSON.stringify(s));
      this.saveStatus.set({ kind: 'saved', message: 'Retirement plan saved to your account.' });
    } catch (e) {
      this.saveStatus.set({ kind: 'error', message: `Save failed: ${(e as Error).message}` });
    }
  }
}

/** Keeps only known fields, as numbers, so an old or hand-edited save can't break the page. */
function clean(raw: Partial<RetirementState>): RetirementState {
  const d = defaultRetirementState();
  const out = { ...d } as Record<string, unknown>;
  for (const k of Object.keys(d) as (keyof RetirementState)[]) {
    if (!(k in raw)) continue;
    out[k] = k === 'fromBudget' ? Boolean(raw[k]) : Number.isFinite(Number(raw[k])) ? Number(raw[k]) : d[k];
  }
  return out as unknown as RetirementState;
}
