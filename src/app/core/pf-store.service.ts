import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { computeMetrics, isEmptyState } from './pf-calcs';
import { localIsoSeconds, payloadToState, stateToPayload } from './pf-payload';
import { Deductions, defaultPfState, PfPayload, PfState, Row, TableKey } from './models';
import { SupabaseService } from './supabase.service';

export type SaveStatus = { kind: 'idle' | 'saving' | 'saved' | 'error'; message?: string };

/** Dashboard state. Lives at the root so it survives moving between pages. */
@Injectable({ providedIn: 'root' })
export class PfStore {
  private readonly sb = inject(SupabaseService);

  readonly state = signal<PfState>(defaultPfState());
  readonly metrics = computed(() => computeMetrics(this.state()));
  readonly isEmpty = computed(() => isEmptyState(this.metrics()));
  readonly loading = signal(false);
  readonly saveStatus = signal<SaveStatus>({ kind: 'idle' });
  /** Snapshot of what's in the account (or the starting rows, for guests), to show unsaved changes. */
  private readonly savedSnap = signal(JSON.stringify(defaultPfState()));
  readonly dirty = computed(() => JSON.stringify(this.state()) !== this.savedSnap());

  private loadedFor: string | null = null;

  constructor() {
    // Load saved numbers once per sign-in; clear them on sign-out so the next person starts fresh.
    effect(() => {
      const id = this.sb.user()?.id ?? null;
      if (!this.sb.ready()) return;
      if (id && id !== this.loadedFor) {
        this.loadedFor = id;
        void this.load(id);
      } else if (!id && this.loadedFor) {
        this.loadedFor = null;
        this.reset();
      }
    });
  }

  private async load(userId: string) {
    this.loading.set(true);
    try {
      const saved = await this.sb.loadState<PfPayload>('pf_state', userId);
      if (saved) this.state.set(payloadToState(saved));
      this.savedSnap.set(JSON.stringify(this.state()));
    } catch (e) {
      console.error('Could not load saved dashboard', e);
    } finally {
      this.loading.set(false);
    }
  }

  async save(): Promise<void> {
    const id = this.sb.user()?.id;
    if (!id) return;
    this.saveStatus.set({ kind: 'saving' });
    try {
      const savedAt = localIsoSeconds();
      await this.sb.saveState('pf_state', id, stateToPayload(this.state(), this.metrics(), savedAt));
      this.state.update((s) => ({ ...s, savedAt }));
      this.savedSnap.set(JSON.stringify(this.state()));
      this.saveStatus.set({ kind: 'saved', message: 'Saved to your account.' });
    } catch (e) {
      this.saveStatus.set({ kind: 'error', message: `Save failed: ${(e as Error).message}` });
    }
  }

  setTable(key: TableKey, rows: Row[]) {
    this.state.update((s) => ({ ...s, tables: { ...s.tables, [key]: rows } }));
  }

  setDeduction(key: keyof Deductions, value: number) {
    this.state.update((s) => ({ ...s, deductions: { ...s.deductions, [key]: value } }));
  }

  setUseBreakdown(on: boolean) {
    this.state.update((s) => ({ ...s, useBreakdown: on }));
  }

  reset() {
    this.state.set(defaultPfState());
    this.saveStatus.set({ kind: 'idle' });
    if (!this.sb.user()) this.savedSnap.set(JSON.stringify(this.state()));
  }
}
