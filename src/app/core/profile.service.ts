import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { clearLocal, readLocal, writeLocal } from './local';
import { SupabaseService } from './supabase.service';

const LOCAL_KEY = 'sparechange:name';
export const NAME_MAX = 40;

/**
 * The name SpareChange greets you by. Saved with the account when you're logged in,
 * otherwise in this browser. A name set as a guest moves to the account on first login.
 */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly sb = inject(SupabaseService);
  private readonly localName = signal(readLocal<string>(LOCAL_KEY) ?? '');

  readonly name = computed(() => {
    const u = this.sb.user();
    const n = u ? String(u.user_metadata?.['first_name'] ?? '') : this.localName();
    return n.trim().slice(0, NAME_MAX);
  });

  constructor() {
    effect(() => {
      const u = this.sb.user();
      if (!u) return;
      const guest = untracked(this.localName).trim();
      if (guest && !String(u.user_metadata?.['first_name'] ?? '').trim()) {
        void this.sb.setFirstName(guest).then(() => this.clearGuest(), () => {});
      } else if (guest) {
        this.clearGuest();
      }
    });
  }

  async setName(raw: string): Promise<void> {
    const name = raw.trim().slice(0, NAME_MAX);
    if (this.sb.user()) {
      await this.sb.setFirstName(name);
    } else {
      this.localName.set(name);
      if (name) writeLocal(LOCAL_KEY, name);
      else clearLocal(LOCAL_KEY);
    }
  }

  private clearGuest() {
    this.localName.set('');
    clearLocal(LOCAL_KEY);
  }
}

/** Adds ", Name" or " Name" only when there is a name: cheer('Nice start', name, '!') */
export function withName(text: string, name: string, end = '.') {
  return name ? `${text}, ${name}${end}` : `${text}${end}`;
}
