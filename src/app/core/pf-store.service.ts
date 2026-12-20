import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { clearLocal, readLocal, writeLocal } from './local';
import { computeMetrics, isEmptyState } from './pf-calcs';
import { localIsoSeconds, payloadToState, stateToPayload } from './pf-payload';
import { Deductions, defaultPfState, PfPayload, PfState, Row, TableKey } from './models';
import { SupabaseService } from './supabase.service';

export type SaveStatus = { kind: 'idle' | 'saving' | 'saved' | 'error'; message?: string };

const LOCAL_KEY = 'sparechange:budget';
/** How long after the last keystroke an account autosave fires. */
const AUTOSAVE_MS = 1200;

/**
 * Budget state. Lives at the root so it survives moving between pages.
 * Saves itself: to this browser for guests, to the account (after a short pause in typing) when logged in.
 */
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
    // Guests pick up where they left off in this browser.
    const local = readLocal<PfPayload>(LOCAL_KEY);
    if (local) this.state.set(payloadToState(local));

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
        clearLocal(LOCAL_KEY);
      }
    });

    // Autosave.
    effect((onCleanup) => {
      const state = this.state();
      if (!this.sb.ready() || this.loading()) return;
      const user = this.sb.user();
      if (!user) {
        const t = setTimeout(() => writeLocal(LOCAL_KEY, stateToPayload(state, untracked(this.metrics), state.savedAt ?? '')), 300);
        onCleanup(() => clearTimeout(t));
        return;
      }
      // One save at a time; when it finishes this effect runs again and picks up anything newer.
      if (this.saveStatus().kind === 'saving' || !this.dirty()) return;
      // After a failed save, wait longer before trying again so a bad connection isn't hammered.
      const t = setTimeout(() => void this.save(), this.saveStatus().kind === 'error' ? 10000 : AUTOSAVE_MS);
      onCleanup(() => clearTimeout(t));
    });
  }

  private async load(userId: string) {
    this.loading.set(true);
    try {
      const saved = await this.sb.loadState<PfPayload>('pf_state', userId);
      if (saved) {
        this.state.set(payloadToState(saved));
        this.savedSnap.set(JSON.stringify(this.state()));
      } else {
        // First login: whatever they entered as a guest becomes their account's numbers (autosave picks it up).
        this.savedSnap.set(JSON.stringify(defaultPfState()));
      }
      clearLocal(LOCAL_KEY);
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
      // Snapshot what is being saved, so edits made while the request is in flight still count as unsaved.
      const sent = { ...this.state(), savedAt };
      await this.sb.saveState('pf_state', id, stateToPayload(sent, computeMetrics(sent), savedAt));
      this.state.update((s) => ({ ...s, savedAt }));
      this.savedSnap.set(JSON.stringify(sent));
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
