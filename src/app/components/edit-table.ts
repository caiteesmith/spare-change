// Replaces st.data_editor: edits apply as you type, rows can be added and removed.
import { Component, computed, input, output } from '@angular/core';
import { money } from '../core/format';
import { Num } from './num';
import { ColumnDef, Row } from '../core/models';

@Component({
  selector: 'app-edit-table',
  imports: [Num],
  template: `
    <div class="tbl" role="table" [attr.aria-label]="caption()">
      <div class="head" role="row" [style.grid-template-columns]="grid()">
        @for (c of columns(); track c.key) {
          <span role="columnheader" [class.num]="c.type === 'number'">{{ c.label }}</span>
        }
        <span></span>
      </div>
      @for (r of rows(); track $index; let i = $index) {
        <div class="row" role="row" [style.grid-template-columns]="grid()" animate.enter="row-in" animate.leave="row-out">
          @for (c of columns(); track c.key) {
            @if (c.type === 'number') {
              <input role="cell" class="num" type="number" inputmode="decimal" min="0" [attr.max]="c.max ?? null"
                [attr.step]="c.step ?? 1" [value]="r[c.key] || ''" placeholder="0.00"
                [attr.aria-label]="c.label + ', ' + (r[columns()[0].key] || 'row ' + (i + 1))"
                (input)="set(i, c, $any($event.target).value)" />
            } @else {
              <input role="cell" type="text" [value]="r[c.key]" [placeholder]="c.placeholder || ''"
                [attr.aria-label]="c.label + ', row ' + (i + 1)" (input)="set(i, c, $any($event.target).value)" />
            }
          }
          <button class="x" type="button" (click)="remove(i)" [attr.aria-label]="'Remove ' + (r[columns()[0].key] || 'row')" title="Remove row">×</button>
        </div>
      }
      <div class="foot" [style.grid-template-columns]="grid()">
        <button type="button" class="add" (click)="add()">+ Add row</button>
        @if (totalKey(); as k) {
          <span class="total">Total <b><app-num [value]="total()" format="money" /></b></span>
        }
      </div>
    </div>
  `,
  styles: `
    .tbl { border: 1px solid var(--line); border-radius: 12px; background: var(--sheet); overflow: hidden; }
    .head, .row { display: grid; align-items: center; }
    .head { font-size: 12px; color: var(--ink-3); font-weight: 500; background: var(--paper-2); border-bottom: 1px solid var(--rule); }
    .head span { padding: 7px 10px; }
    .row { border-bottom: 1px solid var(--rule-2); }
    .row-in { animation: row-in .28s var(--ease-out); }
    .row-out { animation: row-out .2s ease-in forwards; }
    @keyframes row-in { from { opacity: 0; transform: translateY(-6px); } }
    @keyframes row-out { to { opacity: 0; transform: translateX(12px); } }
    .x { transition: color .15s, background .15s, transform .15s var(--ease-spring); }
    .x:hover { transform: rotate(90deg); }
    .num { text-align: right; }
    input { width: 100%; min-width: 0; border: 0; background: transparent; color: var(--ink); font: inherit; padding: 8px 10px; border-radius: 0; }
    input:focus { outline: none; background: var(--accent-wash); box-shadow: inset 0 -2px 0 var(--accent); }
    input:focus-visible { outline: none; }
    input::placeholder { color: var(--ink-3); opacity: .7; }
    input[type=number] { font-variant-numeric: tabular-nums; -moz-appearance: textfield; }
    input[type=number]::-webkit-inner-spin-button { display: none; }
    .x { border: 0; background: none; color: var(--ink-3); font-size: 18px; cursor: pointer; width: 32px; height: 32px; border-radius: 8px; }
    .x:hover { color: var(--bad); background: var(--bad-wash); }
    .foot { display: flex; justify-content: space-between; align-items: center; padding: 4px 6px 4px 4px; }
    .add { border: 0; background: none; color: var(--link); font: inherit; font-weight: 600; font-size: 13px; padding: 6px 8px; cursor: pointer; border-radius: 8px; }
    .add:hover { background: var(--link-wash); }
    .total { font-size: 13px; color: var(--ink-2); padding-right: 6px; }
    .total b { color: var(--ink); margin-left: 6px; }
  `,
})
export class EditTable {
  readonly columns = input.required<ColumnDef[]>();
  readonly rows = input.required<Row[]>();
  readonly caption = input('');
  /** Column to total in the footer; defaults to the first number column. */
  readonly totalKey = input<string | null | undefined>(undefined);
  readonly rowsChange = output<Row[]>();

  readonly grid = computed(() =>
    this.columns().map((c, i) => (i === 0 ? 'minmax(120px,1.4fr)' : c.type === 'number' ? 'minmax(90px,1fr)' : 'minmax(80px,1.1fr)')).join(' ') + ' 36px',
  );
  readonly total = computed(() => {
    const k = this.totalKey();
    return k ? this.rows().reduce((t, r) => t + (Number(r[k]) || 0), 0) : 0;
  });
  fmt = money;

  set(i: number, c: ColumnDef, raw: string) {
    let v: string | number = raw;
    if (c.type === 'number') {
      const n = parseFloat(raw);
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
