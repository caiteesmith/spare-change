import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../core/supabase.service';

@Component({
  selector: 'app-account-panel',
  imports: [FormsModule],
  template: `
    @if (sb.user(); as user) {
      <p class="who">Logged in as <b>{{ user.email }}</b></p>
      <button class="btn quiet full" (click)="sb.signOut()">Log out</button>
    } @else {
      <p class="muted small">
        You can use this tool without an account. If you want to save and come back later, log in or sign up.
      </p>
      <details [open]="open()" (toggle)="open.set($any($event.target).open)">
        <summary>Log in / Sign up</summary>
        <form (ngSubmit)="submit()">
          <div class="seg">
            <button type="button" [class.on]="mode() === 'login'" (click)="mode.set('login'); message.set('')">Log in</button>
            <button type="button" [class.on]="mode() === 'signup'" (click)="mode.set('signup'); message.set('')">Sign up</button>
          </div>
          <label>Email <input type="email" name="email" [(ngModel)]="email" required autocomplete="email" /></label>
          <label>Password
            <input type="password" name="password" [(ngModel)]="password" required minlength="6"
              [attr.autocomplete]="mode() === 'login' ? 'current-password' : 'new-password'" />
          </label>
          <button class="btn primary full" type="submit" [disabled]="busy()">
            {{ mode() === 'login' ? 'Log in' : 'Create account' }}
          </button>
          @if (message()) { <p class="msg small" [class.error]="isError()">{{ message() }}</p> }
        </form>
      </details>
    }
  `,
  styles: `
    .who { font-size: 13px; margin: 0 0 8px; color: var(--ink-2); word-break: break-all; }
    .who b { color: var(--ink); }
    details { border: 1px solid var(--rule); border-radius: 12px; background: var(--sheet); }
    summary { padding: 9px 12px; font-weight: 600; font-size: 14px; cursor: pointer; }
    form { padding: 0 12px 12px; display: grid; gap: 10px; }
    label { display: grid; gap: 4px; font-size: 13px; color: var(--ink-2); }
    .seg { display: grid; grid-template-columns: 1fr 1fr; background: var(--paper-2); border-radius: 9px; padding: 3px; }
    .seg button { border: 0; background: none; padding: 6px; border-radius: 7px; font: inherit; font-size: 13px; color: var(--ink-2); cursor: pointer; }
    .seg button.on { background: var(--sheet); color: var(--ink); font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,.08); }
    .msg { margin: 0; }
  `,
})
export class AccountPanel {
  readonly sb = inject(SupabaseService);
  readonly mode = signal<'login' | 'signup'>('login');
  readonly open = signal(false);
  readonly busy = signal(false);
  readonly message = signal('');
  readonly isError = signal(false);
  email = '';
  password = '';

  async submit() {
    this.busy.set(true);
    this.message.set('');
    try {
      if (this.mode() === 'login') {
        await this.sb.signIn(this.email, this.password);
        this.password = '';
      } else {
        const needsConfirm = await this.sb.signUp(this.email, this.password);
        this.isError.set(false);
        this.message.set(needsConfirm ? 'Check your email to confirm your account, then log in.' : 'Account created.');
        this.password = '';
        if (needsConfirm) this.mode.set('login');
      }
    } catch (e) {
      this.isError.set(true);
      this.message.set(`${this.mode() === 'login' ? 'Login' : 'Signup'} failed: ${(e as Error).message}`);
    } finally {
      this.busy.set(false);
    }
  }
}
