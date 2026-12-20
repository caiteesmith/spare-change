import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NAME_MAX, ProfileService } from '../core/profile.service';
import { SupabaseService } from '../core/supabase.service';

@Component({
  selector: 'app-account-panel',
  imports: [FormsModule, RouterLink],
  template: `
    @if (sb.user(); as user) {
      <p class="who">Logged in as <b>{{ user.email }}</b></p>
      <form class="name" (ngSubmit)="saveName()">
        <label class="field">What should we call you?
          <span class="row">
            <input type="text" name="nameDraft" [(ngModel)]="nameDraft" [maxlength]="max" autocomplete="given-name" placeholder="First name" />
            <button class="btn" type="submit" [disabled]="busy() || nameDraft.trim() === profile.name()">Save</button>
          </span>
        </label>
        @if (nameMsg()) { <p class="msg small" [class.error]="isError()">{{ nameMsg() }}</p> }
      </form>
      <a class="change-pw" routerLink="/reset-password">Change password</a>
      <button class="btn full" (click)="sb.signOut()">Log out</button>
    } @else if (mode() === 'forgot') {
      <form (ngSubmit)="sendReset()">
        <p class="title">Reset your password</p>
        <p class="small muted">Enter the email you signed up with and we'll send a link to set a new password.</p>
        <label class="field">Email <input type="email" name="email" [(ngModel)]="email" required autocomplete="email" /></label>
        <button class="btn primary full" type="submit" [disabled]="busy() || !email.trim()">Send reset link</button>
        @if (message()) { <p class="msg small" [class.error]="isError()">{{ message() }}</p> }
        <button class="link" type="button" (click)="mode.set('login'); message.set('')">Back to log in</button>
      </form>
    } @else {
      <form (ngSubmit)="submit()">
        <div class="seg-ctl wide">
          <button type="button" [class.on]="mode() === 'login'" (click)="mode.set('login'); message.set('')">Log in</button>
          <button type="button" [class.on]="mode() === 'signup'" (click)="mode.set('signup'); message.set('')">Sign up</button>
        </div>
        <p class="small muted">An account lets you save your numbers and pick up where you left off.</p>
        @if (mode() === 'signup') {
          <label class="field">First name <input type="text" name="firstName" [(ngModel)]="firstName" required [maxlength]="max" autocomplete="given-name" /></label>
        }
        <label class="field">Email <input type="email" name="email" [(ngModel)]="email" required autocomplete="email" /></label>
        <label class="field">Password
          <input type="password" name="password" [(ngModel)]="password" required minlength="6"
            [attr.autocomplete]="mode() === 'login' ? 'current-password' : 'new-password'" />
        </label>
        @if (mode() === 'login') {
          <button class="link forgot" type="button" (click)="mode.set('forgot'); message.set('')">Forgot password?</button>
        }
        <button class="btn primary full" type="submit" [disabled]="busy() || (mode() === 'signup' && !firstName.trim())">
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
    .name { margin-bottom: 12px; gap: 6px; }
    .title { font-weight: 600; }
    .link { font: inherit; font-size: 13px; color: var(--link); background: none; border: 0; padding: 0; cursor: pointer; justify-self: start; }
    .link:hover { text-decoration: underline; }
    .forgot { justify-self: end; margin-top: -4px; }
    .change-pw { display: inline-block; font-size: 13px; color: var(--link); margin-bottom: 10px; }
    .row { display: flex; gap: 8px; }
    .row input { flex: 1; min-width: 0; }
  `,
})
export class AccountPanel {
  readonly sb = inject(SupabaseService);
  readonly mode = signal<'login' | 'signup' | 'forgot'>('login');
  readonly busy = signal(false);
  readonly message = signal('');
  readonly isError = signal(false);
  readonly profile = inject(ProfileService);
  readonly nameMsg = signal('');
  readonly max = NAME_MAX;
  email = '';
  password = '';
  firstName = '';
  nameDraft = '';

  constructor() {
    // Keep the field showing the saved name (it arrives after login).
    effect(() => {
      this.nameDraft = this.profile.name();
    });
  }

  async sendReset() {
    this.busy.set(true);
    this.message.set('');
    try {
      await this.sb.sendPasswordReset(this.email);
      this.isError.set(false);
      this.message.set(`If ${this.email.trim()} has an account, a reset link is on its way. Check your inbox and spam folder.`);
    } catch (e) {
      this.isError.set(true);
      this.message.set(`Couldn't send the reset link: ${(e as Error).message}`);
    } finally {
      this.busy.set(false);
    }
  }

  async saveName() {
    this.busy.set(true);
    this.nameMsg.set('');
    try {
      await this.profile.setName(this.nameDraft);
      this.isError.set(false);
      this.nameMsg.set(this.nameDraft.trim() ? `Nice to meet you, ${this.nameDraft.trim()}!` : 'Name removed.');
    } catch (e) {
      this.isError.set(true);
      this.nameMsg.set(`Couldn't save your name: ${(e as Error).message}`);
    } finally {
      this.busy.set(false);
    }
  }

  async submit() {
    this.busy.set(true);
    this.message.set('');
    try {
      if (this.mode() === 'login') {
        await this.sb.signIn(this.email, this.password);
        this.password = '';
      } else {
        const needsConfirm = await this.sb.signUp(this.email, this.password, this.firstName);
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
