import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Metric } from '../components/edit-table';
import { RetireChart } from '../components/retire-chart';
import { Slider, SliderPreset } from '../components/slider';
import { money0f, num } from '../core/format';
import { PfStore } from '../core/pf-store.service';
import { projectAt } from '../core/retirement';
import { RetirementState, RetirementStore } from '../core/retirement-store.service';
import { ProfileService } from '../core/profile.service';
import { SupabaseService } from '../core/supabase.service';

type NumKey = { [K in keyof RetirementState]: RetirementState[K] extends number ? K : never }[keyof RetirementState];

@Component({
  selector: 'app-retirement',
  imports: [Metric, RetireChart, Slider, RouterLink],
  templateUrl: './retirement.html',
  styleUrl: './retirement.scss',
})
export class RetirementPage {
  readonly store = inject(RetirementStore);
  readonly pf = inject(PfStore);
  readonly sb = inject(SupabaseService);
  readonly profile = inject(ProfileService);
  readonly s = this.store.state;
  readonly money = money0f;
  readonly thisYear = new Date().getFullYear();

  readonly growthPresets: SliderPreset[] = [
    { label: 'Cautious', value: 5 },
    { label: 'Middle', value: 7 },
    { label: 'Hopeful', value: 9 },
  ];
  readonly retiredPresets: SliderPreset[] = [
    { label: 'Cautious', value: 4 },
    { label: 'Middle', value: 5 },
    { label: 'Hopeful', value: 6 },
  ];
  readonly inflationPresets: SliderPreset[] = [
    { label: 'Low', value: 2 },
    { label: 'Typical', value: 3 },
    { label: 'High', value: 4 },
  ];

  readonly ok = computed(() => {
    const v = this.store.view();
    return 'ok' in v ? v.ok : null;
  });
  readonly error = computed(() => {
    const v = this.store.view();
    return 'error' in v ? v.error : null;
  });

  /** How much of the goal the plan covers, capped for the bar. */
  readonly coverage = computed(() => {
    const r = this.ok();
    if (!r || r.targetIncome <= 0) return null;
    return (r.sustainableIncome / r.targetIncome) * 100;
  });

  /** The same plan if you retired a little earlier or later. */
  readonly compare = computed(() => {
    const s = this.s();
    if (!this.ok()) return [];
    const ages = [...new Set([s.retireAge - 3, s.retireAge, s.retireAge + 2, s.retireAge + 5])].sort((a, b) => a - b);
    return ages
      .map((age) => ({ age, r: projectAt(s, age), current: age === s.retireAge }))
      .filter((row): row is { age: number; r: NonNullable<ReturnType<typeof projectAt>>; current: boolean } => !!row.r);
  });

  /** Budget numbers differ from what's entered, so offer to pull them in again. */
  readonly budgetDiffers = computed(() => {
    if (this.pf.isEmpty()) return false;
    const b = this.store.budget();
    const s = this.s();
    return (
      Math.round(b.contribution) !== s.monthlyContribution ||
      Math.round(b.match) !== s.employerMatch ||
      Math.round(b.balance) !== s.currentBalance ||
      Math.round(b.income) !== s.currentIncome
    );
  });

  set(key: NumKey, value: number) {
    this.store.set(key, value);
  }

  setNum(key: NumKey, raw: string) {
    this.store.set(key, Math.max(0, num(raw)));
  }

  setAge(key: 'currentAge' | 'retireAge' | 'planToAge', raw: string | number) {
    const v = Math.round(num(raw));
    if (v > 0) this.store.set(key, v);
  }

  /** Keeps the three ages in order when one slider passes another. */
  setRetireAge(v: number) {
    const s = this.s();
    this.store.state.update((st) => ({ ...st, retireAge: v, planToAge: Math.max(s.planToAge, v + 1) }));
  }

  setPlanToAge(v: number) {
    const s = this.s();
    this.store.state.update((st) => ({ ...st, planToAge: v, retireAge: Math.min(s.retireAge, v - 1) }));
  }

  ageIn(years: number) {
    return this.thisYear + years;
  }

  floor(n: number) {
    return Math.floor(n);
  }

  isFinite(n: number) {
    return Number.isFinite(n);
  }
}
