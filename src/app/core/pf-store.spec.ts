import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PfStore } from './pf-store.service';
import { SupabaseService } from './supabase.service';

function fakeSupabase(userId: string | null, saved: unknown = null) {
  let release: () => void = () => {};
  const fake = {
    ready: signal(true),
    user: signal(userId ? { id: userId } : null),
    loadState: vi.fn().mockResolvedValue(saved),
    saveState: vi.fn().mockImplementation(() => new Promise<void>((r) => (release = r))),
    finishSave: () => release(),
  };
  return fake;
}

async function flush() {
  TestBed.tick();
  await Promise.resolve();
  await Promise.resolve();
  TestBed.tick();
}

describe('PfStore autosave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('keeps a guest’s numbers in this browser across reloads', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: SupabaseService, useValue: fakeSupabase(null) }] });
    const store = TestBed.inject(PfStore);
    await flush();
    store.setTable('income', [{ Source: 'Job', 'Monthly Amount': 4000, Notes: '' }]);
    await flush();
    vi.advanceTimersByTime(400);
    expect(localStorage.getItem('sparechange:budget')).toContain('4000');

    // "Reload": a fresh store picks the numbers back up.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: SupabaseService, useValue: fakeSupabase(null) }] });
    const again = TestBed.inject(PfStore);
    expect(again.metrics().totalIncome).toBe(4000);
  });

  it('autosaves to the account a moment after the last edit, and never loses edits made mid-save', async () => {
    const sb = fakeSupabase('u1');
    TestBed.configureTestingModule({ providers: [{ provide: SupabaseService, useValue: sb }] });
    const store = TestBed.inject(PfStore);
    await flush();
    await vi.runAllTimersAsync();

    store.setTable('income', [{ Source: 'Job', 'Monthly Amount': 4000, Notes: '' }]);
    await flush();
    vi.advanceTimersByTime(600);
    expect(sb.saveState).not.toHaveBeenCalled(); // still typing
    vi.advanceTimersByTime(700);
    expect(sb.saveState).toHaveBeenCalledTimes(1);
    expect(store.saveStatus().kind).toBe('saving');

    // Edit while the first save is in flight.
    store.setTable('income', [{ Source: 'Job', 'Monthly Amount': 4500, Notes: '' }]);
    sb.finishSave();
    await flush();
    expect(store.saveStatus().kind).toBe('saved');
    expect(store.dirty()).toBe(true); // the 4500 hasn't been saved yet

    vi.advanceTimersByTime(1300);
    expect(sb.saveState).toHaveBeenCalledTimes(2);
    const payload = sb.saveState.mock.calls[1][2] as { tables: { income: { 'Monthly Amount': number }[] } };
    expect(payload.tables.income[0]['Monthly Amount']).toBe(4500);
    sb.finishSave();
    await flush();
    expect(store.dirty()).toBe(false);
  });

  it('moves guest numbers into a brand-new account on first login', async () => {
    localStorage.setItem(
      'sparechange:budget',
      JSON.stringify({ tables: { income: [{ Source: 'Job', 'Monthly Amount': 3000, Notes: '' }] } }),
    );
    const sb = fakeSupabase('new-user', null);
    TestBed.configureTestingModule({ providers: [{ provide: SupabaseService, useValue: sb }] });
    const store = TestBed.inject(PfStore);
    await flush();
    await flush();
    expect(store.metrics().totalIncome).toBe(3000);
    expect(store.dirty()).toBe(true);
    vi.advanceTimersByTime(1300);
    expect(sb.saveState).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('sparechange:budget')).toBeNull();
  });
});
