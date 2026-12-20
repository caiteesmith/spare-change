import { Component, inject } from '@angular/core';
import { EditTable, Metric } from '../components/edit-table';
import { money } from '../core/format';
import { Row, TABLE_COLUMNS, TableKey } from '../core/models';
import { PfStore } from '../core/pf-store.service';

@Component({
  selector: 'app-net-worth',
  imports: [EditTable, Metric],
  template: `
    <div class="page">
      <header class="page-head">
        <div>
          <h1>Net worth</h1>
          <div class="deco-rule"></div>
          <p>Everything you own minus everything you owe. It's about clarity, not pressure.</p>
        </div>
      </header>

      <div class="card totals">
        <div class="metrics">
          <app-metric label="What you own" [value]="money(m().totalAssets)" />
          <app-metric label="What you owe" [value]="money(m().totalLiabilities)" />
          <app-metric label="Net worth" [value]="money(m().netWorth)" [negative]="m().netWorth < 0" />
        </div>
      </div>

      <div class="cols c2">
        <section class="card">
          <h2>What you own</h2>
          <p class="small muted">Account balances and what things are worth today.</p>
          <app-edit-table caption="Assets" [columns]="cols.assets" [rows]="rows('assets')" totalKey="Value" (rowsChange)="set('assets', $event)" />
        </section>
        <section class="card">
          <h2>What you owe</h2>
          <p class="small muted">Balances left on loans, including the mortgage and car.</p>
          <app-edit-table caption="Liabilities" [columns]="cols.liabilities" [rows]="rows('liabilities')" totalKey="Value" (rowsChange)="set('liabilities', $event)" />
        </section>
      </div>
    </div>
  `,
  styles: `
    .totals { margin-bottom: 18px; }
    .cols .card + .card { margin-top: 0; }
    h2 { margin-bottom: 6px; }
  `,
})
export class NetWorthPage {
  readonly store = inject(PfStore);
  readonly m = this.store.metrics;
  readonly cols = TABLE_COLUMNS;
  money = money;
  rows(key: TableKey): Row[] {
    return this.store.state().tables[key] as unknown as Row[];
  }
  set(key: TableKey, rows: Row[]) {
    this.store.setTable(key, rows);
  }
}
