// Small, simple icons that tag each budget category. Drawn on a tile in the category's color.
import { Component, computed, input } from '@angular/core';

const PATHS: Record<string, string> = {
  income: 'M12 4v10m0 0l-4-4m4 4l4-4M5 18h14', // arrow into a tray
  fixed: 'M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z', // house
  essentials: 'M5 7h14l-1.5 9a2 2 0 0 1-2 1.7h-7a2 2 0 0 1-2-1.7zM9 7a3 3 0 0 1 6 0', // basket
  fun: 'M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z', // sparkles
  saving: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z', // shield
  investing: 'M4 18l5-5 4 3 7-8M15 8h5v5', // trending up
  debt: 'M3 7h18v10H3zM3 11h18', // card
};

@Component({
  selector: 'app-cat-icon',
  host: { 'aria-hidden': 'true' },
  template: `<svg viewBox="0 0 24 24"><path [attr.d]="d()" /></svg>`,
  styles: `
    :host { width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center; flex: none;
      background: color-mix(in srgb, var(--cat, var(--gold)) 14%, #fff); color: color-mix(in srgb, var(--cat, var(--gold)) 85%, #000); }
    svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  `,
})
export class CatIcon {
  readonly name = input.required<string>();
  readonly d = computed(() => PATHS[this.name()] ?? PATHS['fun']);
}
