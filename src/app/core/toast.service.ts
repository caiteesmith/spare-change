import { Injectable, signal } from '@angular/core';

export interface Toast { id: number; text: string; tone: 'cheer' | 'gentle' }

/** Small, short-lived messages that cheer people on while they build a budget. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 0;

  show(text: string, tone: Toast['tone'] = 'cheer', ms = 3600) {
    const id = ++this.nextId;
    // Keep at most two on screen so they never pile up while someone types quickly.
    this.toasts.update((t) => [...t.slice(-1), { id, text, tone }]);
    setTimeout(() => this.dismiss(id), ms);
  }

  dismiss(id: number) {
    this.toasts.update((t) => t.filter((x) => x.id !== id));
  }
}
