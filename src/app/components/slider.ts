import { Component, computed, input, output } from '@angular/core';

export interface SliderPreset { label: string; value: number }

/** A labeled range slider with its value shown, an optional hint, and optional quick presets. */
@Component({
  selector: 'app-slider',
  template: `
    <div class="top">
      <label [attr.for]="id">{{ label() }}</label>
      <output [attr.for]="id">{{ shown() }}</output>
    </div>
    <input type="range" [id]="id" [min]="min()" [max]="max()" [step]="step()" [value]="value()"
      [style.--fill]="fill()" [attr.aria-valuetext]="shown()" (input)="emit($any($event.target).value)" />
    @if (presets().length) {
      <div class="presets" role="group" [attr.aria-label]="label() + ' presets'">
        @for (p of presets(); track p.label) {
          <button type="button" [class.on]="p.value === value()" (click)="valueChange.emit(p.value)">
            {{ p.label }} <span>{{ format(p.value) }}</span>
          </button>
        }
      </div>
    }
    @if (hint()) { <p class="hint">{{ hint() }}</p> }
  `,
  styles: `
    :host { display: grid; gap: 6px; }
    .top { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 13px; color: var(--ink-2); }
    output { font-weight: 600; font-size: 15px; color: var(--ink); font-variant-numeric: tabular-nums; }
    input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 22px; background: transparent; cursor: pointer; margin: 0; }
    input[type=range]::-webkit-slider-runnable-track { height: 6px; border-radius: 99px;
      background: linear-gradient(90deg, #ff7a59, #8b5cf6) 0 0 / var(--fill) 100% no-repeat, var(--sunk, #ece8f5); }
    input[type=range]::-moz-range-track { height: 6px; border-radius: 99px; background: var(--sunk, #ece8f5); }
    input[type=range]::-moz-range-progress { height: 6px; border-radius: 99px; background: linear-gradient(90deg, #ff7a59, #8b5cf6); }
    input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; margin-top: -7px; border-radius: 50%;
      background: #fff; border: 2px solid #6d3df0; box-shadow: 0 2px 6px rgba(70, 30, 160, .3); transition: transform .15s var(--ease-out); }
    input[type=range]::-moz-range-thumb { width: 16px; height: 16px; border-radius: 50%; background: #fff; border: 2px solid #6d3df0; box-shadow: 0 2px 6px rgba(70, 30, 160, .3); }
    input[type=range]:active::-webkit-slider-thumb { transform: scale(1.15); }
    input[type=range]:focus-visible { outline: none; }
    input[type=range]:focus-visible::-webkit-slider-thumb { box-shadow: 0 0 0 4px rgba(255, 122, 89, .3); }
    .presets { display: flex; flex-wrap: wrap; gap: 6px; }
    .presets button { font: inherit; font-size: 12.5px; padding: 4px 10px; border-radius: 99px; border: 1px solid var(--line); background: var(--panel-2);
      color: var(--ink-2); cursor: pointer; transition: background .15s, color .15s, border-color .15s; }
    .presets button span { opacity: .7; }
    .presets button.on { background: #5b2ee0; border-color: #5b2ee0; color: #fff; }
    .presets button.on span { opacity: .85; }
    .hint { margin: 0; font-size: 12.5px; color: var(--ink-3); }
  `,
})
export class Slider {
  private static next = 0;
  readonly id = `slider-${Slider.next++}`;

  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly min = input(0);
  readonly max = input(100);
  readonly step = input(1);
  /** How the value reads, e.g. '%' or ' years old'. */
  readonly suffix = input('');
  readonly decimals = input(0);
  readonly hint = input('');
  readonly presets = input<SliderPreset[]>([]);
  readonly valueChange = output<number>();

  readonly fill = computed(() => `${((this.value() - this.min()) / (this.max() - this.min() || 1)) * 100}%`);
  readonly shown = computed(() => this.format(this.value()));

  format(v: number) {
    return `${v.toFixed(this.decimals())}${this.suffix()}`;
  }

  emit(raw: string) {
    const v = Number(raw);
    if (Number.isFinite(v)) this.valueChange.emit(v);
  }
}
