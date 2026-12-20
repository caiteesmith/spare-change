// Editable list of rows. Edits apply as you type; rows can be added and removed.
// Kept deliberately light: empty rows fade back, amounts show with commas, and notes stay hidden until wanted.
import { Component, computed, input, output, signal } from '@angular/core';
import { Num } from './num';
import { ColumnDef, Row } from '../core/models';

const fmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

@Component({
  selector: 'app-edit-table',
  imports: [Num],
  host: { '[style.--accent-c]': 'accent()' },
  template: `
    <div class="tbl" role="table" [attr.aria-label]="caption()">
      <div class="head" role="row" [style.grid-template-columns]="grid()">
        @for (c of cols(); track c.key) {
          <span role="columnheader" [class.amt-h]="c.type === 'number'">{{ c.label }}</span>
        }
        <span></span>
      </div>
      @for (r of rows(); track $index; let i = $index) {
        <div class="row" role="row" [class.empty]="isEmpty(r)" [style.grid-template-columns]="grid()" animate.enter="row-in" animate.leave="row-out">
          @for (c of cols(); track c.key) {
            @if (c.type === 'number') {
              <span class="amt" role="cell">
                @if (c.key !== 'APR %') { <i aria-hidden="true">$</i> }
                <input class="num" type="text" inputmode="decimal" autocomplete="off" [value]="display(r, c, i)" placeholder="0"
                  [attr.aria-label]="c.label + ', ' + (r[cols()[0].key] || 'row ' + (i + 1))"
                  (focus)="focus.set(i + ':' + c.key)" (blur)="focus.set(null)"
                  (input)="set(i, c, $any($event.target).value)" />
              </span>
            } @else {
              <input role="cell" type="text" [class.name]="c === cols()[0]" [value]="r[c.key]" [placeholder]="c.placeholder || ''"
                [attr.aria-label]="c.label + ', row ' + (i + 1)" (input)="set(i, c, $any($event.target).value)" />
            }
          }
          <button class="x" type="button" (click)="remove(i)" [attr.aria-label]="'Remove ' + (r[cols()[0].key] || 'row')" title="Remove row">×</button>
        </div>
      }
      <div class="foot">
        <div class="tools">
          <button type="button" class="add" (click)="add()">+ Add row</button>
          @if (hasOptional()) {
            <button type="button" class="ghost" (click)="showNotes.set(!showNotes())">{{ showNotes() ? 'Hide notes' : 'Add notes' }}</button>
          }
        </div>
        @if (totalKey(); as k) {
          <span class="total">Total <b><app-num [value]="total()" format="money" /></b></span>
        }
      </div>
    </div>
  `,
  styles: `
    :host { --accent-c: var(--gold); display: block; }
    .tbl { border: 1px solid var(--line); border-radius: 14px; background: #fff; overflow: hidden; }
    .head, .row { display: grid; align-items: center; }
    .head { font-size: 12px; color: var(--ink-3); font-weight: 500; border-bottom: 1px solid var(--line-2); }
    .head span { padding: 8px 12px 6px; }
    .row { border-bottom: 1px solid var(--line-2); transition: background .15s; position: relative; }
    .row:last-of-type { border-bottom: 0; }
    .row::before { content: ''; position: absolute; left: 0; top: 8px; bottom: 8px; width: 3px; border-radius: 0 3px 3px 0; background: var(--accent-c); transform: scaleY(0); transition: transform .25s var(--ease-spring); }
    .row:not(.empty)::before { transform: scaleY(1); }
    .row:focus-within { background: color-mix(in srgb, var(--accent-c) 6%, #fff); }
    .row.empty input.name { color: var(--ink-3); }
    .row-in { animation: row-in .28s var(--ease-out); }
    .row-out { animation: row-out .2s ease-in forwards; }
    @keyframes row-in { from { opacity: 0; transform: translateY(-6px); } }
    @keyframes row-out { to { opacity: 0; transform: translateX(12px); } }
    .num { text-align: left; padding-left: 24px; }
    .amt-h { padding-left: 24px !important; }
    input { width: 100%; min-width: 0; border: 0; background: transparent; color: var(--ink); font: inherit; padding: 10px 12px; border-radius: 0; }
    input.name { font-weight: 500; }
    input:focus { outline: none; }
    input:focus-visible { outline: none; }
    input::placeholder { color: var(--ink-3); opacity: .6; }
    input[type=number] { font-variant-numeric: tabular-nums; -moz-appearance: textfield; }
    input[type=number]::-webkit-inner-spin-button { display: none; }
    .amt { display: flex; align-items: center; position: relative; }
    .amt i { position: absolute; left: 13px; font-style: normal; color: var(--ink-3); font-size: 14px; pointer-events: none; }
    .amt input { font-weight: 600; }
    .row.empty .amt input { font-weight: 400; }
    .amt input:focus { box-shadow: inset 0 -2px 0 var(--accent-c); }
    .x { border: 0; background: none; color: var(--ink-3); font-size: 18px; cursor: pointer; width: 30px; height: 30px; border-radius: 8px; opacity: 0; transition: opacity .15s, color .15s, background .15s, transform .15s var(--ease-spring); }
    .row:hover .x, .row:focus-within .x, .x:focus-visible { opacity: 1; }
    .x:hover { color: var(--bad); background: var(--bad-wash); transform: rotate(90deg); }
    @media (hover: none) { .x { opacity: .6; } }
    .foot { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 4px 8px; padding: 6px 12px 6px 6px; background: var(--panel-2); border-top: 1px solid var(--line-2); }
    .tools { display: flex; gap: 2px; }
    .add, .ghost, .total { white-space: nowrap; }
    .add, .ghost { border: 0; background: none; font: inherit; font-weight: 600; font-size: 13px; padding: 6px 8px; cursor: pointer; border-radius: 8px; }
    .add { color: color-mix(in srgb, var(--accent-c) 80%, #000); }
    .add:hover { background: color-mix(in srgb, var(--accent-c) 12%, #fff); }
    .ghost { color: var(--ink-3); font-weight: 500; }
    .ghost:hover { color: var(--ink); background: var(--line-2); }
    .total { font-size: 13px; color: var(--ink-2); }
    .total b { color: var(--ink); margin-left: 6px; font-size: 15px; }
  `,
})
export class EditTable {
  readonly columns = input.required<ColumnDef[]>();
  readonly rows = input.required<Row[]>();
  readonly caption = input('');
  /** Category color for the row markers, focus line and Add button. */
  readonly accent = input('var(--gold)');
  readonly totalKey = input<string | null | undefined>(undefined);
  readonly rowsChange = output<Row[]>();

  readonly showNotes = signal(false);
  readonly focus = signal<string | null>(null);

  readonly hasOptional = computed(() => this.columns().some((c) => c.optional));
  readonly cols = computed(() => this.columns().filter((c) => !c.optional || this.showNotes()));
  private readonly firstNumber = computed(() => this.columns().find((c) => c.type === 'number')?.key);

  readonly grid = computed(() =>
    this.cols().map((c, i) => (i === 0 ? 'minmax(130px,1.5fr)' : c.type === 'number' ? 'minmax(110px,1fr)' : 'minmax(110px,1.2fr)')).join(' ') + ' 38px',
  );
  readonly total = computed(() => {
    const k = this.totalKey();
    return k ? this.rows().reduce((t, r) => t + (Number(r[k]) || 0), 0) : 0;
  });

  isEmpty(r: Row) {
    const k = this.firstNumber();
    return !k || !(Number(r[k]) > 0);
  }

  isFocused(i: number, c: ColumnDef) {
    return this.focus() === i + ':' + c.key;
  }

  /** Raw number while typing; commas once you move on. Zero shows as an empty field with a placeholder. */
  display(r: Row, c: ColumnDef, i: number) {
    const v = Number(r[c.key]) || 0;
    if (!v) return '';
    return this.isFocused(i, c) ? String(v) : fmt.format(v);
  }

  set(i: number, c: ColumnDef, raw: string) {
    let v: string | number = raw;
    if (c.type === 'number') {
      const n = parseFloat(String(raw).replace(/,/g, ''));
      v = Number.isFinite(n) ? Math.min(Math.max(n, 0), c.max ?? Infinity) : 0;
    }
    this.rowsChange.emit(this.rows().map((r, j) => (j === i ? { ...r, [c.key]: v } : r)));
  }

  add() {
    const blank: Row = {};
    for (const c of this.columns()) blank[c.key] = c.type === 'number' ? 0 : '';
    this.rowsChange.emit([...this.rows(), blank]);
  }

  remove(i: number) {
    this.rowsChange.emit(this.rows().filter((_, j) => j !== i));
  }
}

/** A labeled number, like st.metric. */
@Component({
  selector: 'app-metric',
  host: { class: 'metric', '[class.neg]': 'negative()' },
  template: `
    <span class="m-label">{{ label() }}@if (help()) {<abbr [title]="help()" aria-hidden="true">?</abbr>}</span>
    <span class="m-value">{{ value() }}</span>
    @if (help()) { <span class="sr">{{ help() }}</span> }
  `,
})
export class Metric {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly help = input('');
  readonly negative = input(false);
}

