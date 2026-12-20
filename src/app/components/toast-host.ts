import { Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';

@Component({
  selector: 'app-toast-host',
  template: `
    <div class="stack" role="status" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <button class="toast" [class.gentle]="t.tone === 'gentle'" animate.enter="t-in" animate.leave="t-out" (click)="toast.dismiss(t.id)">
          <span class="icon" aria-hidden="true">{{ t.tone === 'gentle' ? '♥' : '¢' }}</span>
          <span>{{ t.text }}</span>
        </button>
      }
    </div>
  `,
  styles: `
    .stack { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 50; display: grid; gap: 8px; justify-items: center; pointer-events: none; width: min(92vw, 440px); }
    .toast {
      pointer-events: auto; display: flex; align-items: center; gap: 10px; text-align: left;
      font: inherit; font-size: 14px; font-weight: 500; color: var(--ink); cursor: pointer;
      background: #fff; border: 0; border-radius: 999px; padding: 9px 16px 9px 9px;
      box-shadow: 0 2px 4px rgba(30, 10, 80, .15), 0 18px 40px -14px rgba(16, 4, 60, .6);
    }
    .icon {
      width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; flex: none;
      font-weight: 700; color: #fff; background: linear-gradient(135deg, #ff8a3d, #ff4f8b 55%, #8b5cf6);
    }
    .gentle .icon { background: #ff8fab; }
    .t-in { animation: t-in .45s var(--ease-spring); }
    .t-out { animation: t-out .25s ease-in forwards; }
    @keyframes t-in { from { opacity: 0; transform: translateY(14px) scale(.92); } }
    @keyframes t-out { to { opacity: 0; transform: translateY(8px) scale(.96); } }
  `,
})
export class ToastHost {
  readonly toast = inject(ToastService);
}
