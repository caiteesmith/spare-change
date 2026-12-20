import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SupabaseService } from '../core/supabase.service';

@Component({
  selector: 'app-account-panel',
  imports: [FormsModule],
  template: `
    @if (sb.user(); as user) {
      <p class="who">Logged in as <b>{{ user.email }}</b></p>
      <button class="btn full" (click)="sb.signOut()">Log out</button>
    } @else {
      <form (ngSubmit)="submit()">
        <div class="seg-ctl wide">
          <button type="button" [class.on]="mode() === 'login'" (click)="mode.set('login'); message.set('')">Log in</button>
          <button type="button" [class.on]="mode() === 'signup'" (click)="mode.set('signup'); message.set('')">Sign up</button>
        </div>
        <p class="small muted">An account lets you save your numbers and pick up where you left off.</p>
        <label class="field">Email <input type="email" name="email" [(ngModel)]="email" required autocomplete="email" /></label>
        <label class="field">Password
          <input type="password" name="password" [(ngModel)]="password" required minlength="6"
            [attr.autocomplete]="mode() === 'login' ? 'current-password' : 'new-password'" />
        </label>
        <button class="btn primary full" type="submit" [disabled]="busy()">
          {{ mode() === 'login' ? 'Log in' : 'Create account' }}
        </button>
        @if (message()) { <p class="msg small" [class.error]="isError()">{{ message() }}</p> }
      </form>
    }
  `,
  styles: `
    .who { font-size: 14px; margin: 0 0 10px; color: var(--ink-2); word-break: break-all; }
    .who b { color: var(--ink); font-weight: 500; }
    form { display: grid; gap: 10px; }
    .wide { display: grid; grid-template-columns: 1fr 1fr; }
    p { margin: 0; }
  `,
})
export class AccountPanel {
  readonly sb = inject(SupabaseService);
  readonly mode = signal<'login' | 'signup'>('login');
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
      this.message.set(`${this.mode() === 'login' ? 'Login' : 'Sign-up'} failed: ${(e as Error).message}`);
    } finally {
      this.busy.set(false);
    }
  }
}
