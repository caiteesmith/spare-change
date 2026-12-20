// Cheers people on as they build a budget: a message per milestone, coins when things go well,
// and a kind word (never a scolding) when the month comes up short.
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { money0f } from './format';
import { PfStore } from './pf-store.service';
import { ProfileService, withName } from './profile.service';
import { ToastService } from './toast.service';

export interface Step { key: string; label: string; done: boolean; anchor: string; color: string }

const CHEERS: Record<string, (name: string) => string> = {
  income: (n) => `Income's in. ${withName('Nice start', n, '!')}`,
  fixed: () => 'Fixed bills done. Those are the big ones.',
  essentials: (n) => `Essentials covered. ${withName('Over halfway there', n, '!')}`,
  fun: () => 'Fun money counts too. Good call including it.',
  saving: () => 'Paying yourself first. Future you says thanks.',
};

@Injectable({ providedIn: 'root' })
export class CoachService {
  private readonly store = inject(PfStore);
  private readonly toast = inject(ToastService);
  private readonly profile = inject(ProfileService);

  readonly steps = computed<Step[]>(() => {
    const m = this.store.metrics();
    return [
      { key: 'income', label: 'Income', done: m.totalIncome > 0, anchor: 'income', color: 'var(--c-income)' },
      { key: 'fixed', label: 'Fixed bills', done: m.fixedTotal > 0, anchor: 'fixed', color: 'var(--c-fixed)' },
      { key: 'essentials', label: 'Essentials', done: m.essentialTotal > 0, anchor: 'essentials', color: 'var(--c-essentials)' },
      { key: 'fun', label: 'Fun stuff', done: m.nonessentialTotal > 0, anchor: 'fun', color: 'var(--c-fun)' },
      { key: 'saving', label: 'Saving', done: m.savingTotal + m.investingTotal > 0, anchor: 'saving', color: 'var(--c-saving)' },
    ];
  });
  readonly doneCount = computed(() => this.steps().filter((s) => s.done).length);
  readonly complete = computed(() => this.doneCount() === this.steps().length);

  /** Bump to fire coin bursts. */
  readonly spareBurst = signal(0);
  readonly completeBurst = signal(0);
  /** Which step just got checked off, for a little pop on its badge. */
  readonly justDone = signal<string | null>(null);

  private prev: { done: Record<string, boolean>; complete: boolean; remaining: number } | null = null;

  constructor() {
    effect(() => {
      const steps = this.steps();
      const complete = this.complete();
      const remaining = this.store.metrics().remaining;
      const hasIncome = this.store.metrics().netIncome > 0;
      // Only react to the person's own edits, not to loading saved numbers or resetting.
      const editing = this.store.dirty() && !this.store.loading();
      const now = { done: Object.fromEntries(steps.map((s) => [s.key, s.done])), complete, remaining };
      const prev = this.prev;
      this.prev = now;
      if (!prev || !editing) return;

      untracked(() => {
        if (complete && !prev.complete) {
          this.completeBurst.update((n) => n + 1);
          if (remaining > 0) this.spareBurst.update((n) => n + 1);
          const name = this.profile.name();
          this.toast.show(remaining >= 0 ? `${withName('Good job', name, '!')} Budget complete, with ${money0f(remaining)} of spare change.` : 'Budget complete! Now we can see exactly where to adjust.');
          return;
        }
        const newlyDone = steps.find((s) => s.done && !prev.done[s.key]);
        if (newlyDone) {
          this.justDone.set(newlyDone.key);
          setTimeout(() => this.justDone.set(null), 700);
          this.toast.show(CHEERS[newlyDone.key](this.profile.name()));
        }
        if (hasIncome && prev.remaining <= 0 && remaining > 0) {
          this.spareBurst.update((n) => n + 1);
          if (!newlyDone) this.toast.show(`Back in the black: ${money0f(remaining)} to spare.`);
        } else if (hasIncome && prev.remaining >= 0 && remaining < 0 && !newlyDone) {
          this.toast.show('A little short this month. Totally fixable; trimming one non-essential is a good first step.', 'gentle', 5000);
        }
      });
    });
  }
}
