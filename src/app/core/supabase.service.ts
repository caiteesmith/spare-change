import { Injectable, computed, signal } from '@angular/core';
import { createClient, Session, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

export type StateTable = 'pf_state' | 'mtg_state' | 'ret_state';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient = createClient(environment.supabaseUrl, environment.supabaseAnonKey);

  readonly session = signal<Session | null>(null);
  readonly ready = signal(false);
  readonly user = computed(() => this.session()?.user ?? null);
  /** True after arriving from a password reset email, until a new password is set. */
  readonly recovering = signal(false);

  constructor() {
    this.client.auth.getSession().then(({ data }) => {
      this.session.set(data.session);
      this.ready.set(true);
    });
    this.client.auth.onAuthStateChange((event, session) => {
      this.session.set(session);
      if (event === 'PASSWORD_RECOVERY') this.recovering.set(true);
    });
  }

  async signIn(email: string, password: string): Promise<void> {
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  /** Returns true when the account still needs its email confirmed. */
  async signUp(email: string, password: string, firstName = ''): Promise<boolean> {
    const name = firstName.trim();
    const { data, error } = await this.client.auth.signUp({ email, password, options: name ? { data: { first_name: name } } : undefined });
    if (error) throw error;
    return !data.session;
  }

  /** Adds a feature request. The table accepts inserts only, so nothing is read back. */
  async sendFeatureRequest(req: { area: string; title: string; details: string; email: string | null }): Promise<void> {
    const { error } = await this.client.from('feature_requests').insert({ ...req, user_id: this.user()?.id ?? null });
    if (error) throw error;
  }

  /** Saves the account's first name on the user record, so there's no extra table. */
  async setFirstName(firstName: string): Promise<void> {
    const { data, error } = await this.client.auth.updateUser({ data: { first_name: firstName } });
    if (error) throw error;
    // updateUser fires USER_UPDATED, but set it now so the page doesn't wait on the event.
    const s = this.session();
    if (s && data.user) this.session.set({ ...s, user: data.user });
  }

  /** Emails a reset link. Supabase answers the same whether or not the address has an account. */
  async sendPasswordReset(email: string): Promise<void> {
    const { error } = await this.client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${location.origin}/reset-password`,
    });
    if (error) throw error;
  }

  async updatePassword(password: string): Promise<void> {
    const { error } = await this.client.auth.updateUser({ password });
    if (error) throw error;
    this.recovering.set(false);
  }

  async signOut(): Promise<void> {
    await this.client.auth.signOut();
  }

  /** Reads the one JSON row a user has in pf_state, mtg_state or ret_state. */
  async loadState<T>(table: StateTable, userId: string): Promise<T | null> {
    const { data, error } = await this.client.from(table).select('data').eq('user_id', userId).limit(1);
    if (error) throw error;
    return (data?.[0]?.data as T) ?? null;
  }

  async saveState(table: StateTable, userId: string, data: unknown): Promise<void> {
    const { error } = await this.client.from(table).upsert({ user_id: userId, data }, { onConflict: 'user_id' });
    if (error) throw error;
  }
}
