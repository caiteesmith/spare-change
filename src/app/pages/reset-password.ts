import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SupabaseService } from '../core/supabase.service';

const MIN = 6;

/**
 * Where the reset email lands. Supabase signs the person in from the link, then they pick a new
 * password here. Signed-in users can also use it to change their password.
 */
@Component({
  selector: 'app-reset-password',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page narrow">
      <header class="page-head"><div>
        <h1>{{ sb.recovering() ? 'Set a new password' : 'Change your password' }}</h1>
        <p>Pick something at least {{ min }} characters long that you don't use anywhere else.</p>
      </div></header>

      @if (!sb.ready()) {
        <section class="card"><p class="muted">Checking your link…</p></section>
      } @else if (done()) {
        <section class="card done">
          <h2>Password updated</h2>
          <p>You're logged in with your new password.</p>
          <a class="btn primary" routerLink="/overview">Go to your overview</a>
        </section>
      } @else if (sb.user(); as user) {
        <form class="card" (ngSubmit)="save()">
          <p class="small muted">For {{ user.email }}</p>
          <label class="field">New password
            <input type="password" name="pw" [(ngModel)]="pw" required [minlength]="min" autocomplete="new-password" />
          </label>
          <label class="field">Type it again
            <input type="password" name="pw2" [(ngModel)]="pw2" required autocomplete="new-password" />
            @if (mismatch()) { <span class="hint bad">The passwords don't match yet.</span> }
          </label>
          @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
          <button class="btn primary" type="submit" [disabled]="busy() || !valid()">{{ busy() ? 'Saving…' : 'Save new password' }}</button>
        </form>
      } @else {
        <section class="card">
          <h2>This link has expired</h2>
          <p class="muted">Reset links work once and only for a short time. Open <b>Log in</b> at the top of the page and choose
            <b>Forgot password?</b> to get a fresh one.</p>
        </section>
      }
    </div>
  `,
  styles: `
    .narrow { max-width: 520px; }
    form.card { display: grid; gap: 14px; }
    form .btn { justify-self: start; }
    h2 { margin-bottom: 6px; }
    p { margin: 0; }
    .done { display: grid; gap: 10px; justify-items: start; }
    .hint.bad { font-size: 12.5px; color: var(--bad); }
    .err { color: var(--bad); font-size: 14px; }
  `,
})
export class ResetPasswordPage {
  readonly sb = inject(SupabaseService);
  readonly min = MIN;
  readonly busy = signal(false);
  readonly done = signal(false);
  readonly error = signal('');
  // Plain fields bound with ngModel; mirrored into signals so the checks update as you type.
  private readonly a = signal('');
  private readonly b = signal('');
  get pw() { return this.a(); }
  set pw(v: string) { this.a.set(v); }
  get pw2() { return this.b(); }
  set pw2(v: string) { this.b.set(v); }

  readonly mismatch = computed(() => this.b().length > 0 && this.a() !== this.b());
  readonly valid = computed(() => this.a().length >= MIN && this.a() === this.b());

  async save() {
    if (!this.valid()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.sb.updatePassword(this.a());
      this.done.set(true);
      this.pw = '';
      this.pw2 = '';
    } catch (e) {
      this.error.set(`Couldn't update your password: ${(e as Error).message}`);
    } finally {
      this.busy.set(false);
    }
  }
}
