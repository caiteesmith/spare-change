// Converts between app state and the JSON saved in pf_state.data.
// Mirrors apply_payload_to_state / build_payload_from_state in tools/pf_state.py.
import { num } from './format';
import { Metrics } from './pf-calcs';
import { defaultPfState, monthLabel, PfPayload, PfState, PfTables, Row, TABLE_COLUMNS, TableKey } from './models';

/** Keeps only the expected columns, in order, with numbers coerced (sanitize_editor_df). */
export function sanitizeRows(key: TableKey, rows: unknown): Row[] {
  const cols = TABLE_COLUMNS[key];
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => r && typeof r === 'object')
    .map((r) => {
      const src = r as Record<string, unknown>;
      const out: Row = {};
      for (const c of cols) out[c.key] = c.type === 'number' ? num(src[c.key]) : String(src[c.key] ?? '');
      return out;
    });
}

export function payloadToState(payload: PfPayload | null | undefined): PfState {
  const base = defaultPfState();
  if (!payload || typeof payload !== 'object') return base;

  const gb = payload.gross_breakdown_optional ?? {};
  const settings = payload.settings ?? {};
  const tables = payload.tables ?? {};

  const outTables = {} as PfTables;
  for (const key of Object.keys(base.tables) as TableKey[]) {
    // Like the Python app: a saved payload replaces the table, even when it saved it empty.
    (outTables as unknown as Record<TableKey, Row[]>)[key] = sanitizeRows(key, tables[key] ?? []);
  }

  return {
    monthLabel: payload.month_label ?? base.monthLabel,
    savedAt: typeof payload.saved_at === 'string' ? payload.saved_at : null,
    useBreakdown: !!payload.monthly_cash_flow?.paycheck_breakdown_enabled,
    deductions: {
      taxes: num(gb.taxes),
      retirement: num(gb.retirement_employee),
      match: num(gb.company_match),
      benefits: num(gb.benefits),
      otherSsi: num(gb.other_ssi),
    },
    tables: outTables,
    settings: {
      income_is: settings.income_is ?? base.settings.income_is,
      tax_rate_pct: num(settings.tax_rate_pct),
      gross_mode: settings.gross_mode ?? base.settings.gross_mode,
    },
  };
}

/** Python's datetime.now().isoformat(timespec="seconds"): local time, no zone. */
export function localIsoSeconds(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function stateToPayload(state: PfState, metrics: Metrics, savedAt = localIsoSeconds()): PfPayload {
  const d = state.deductions;
  const tables = {} as Record<TableKey, Row[]>;
  for (const key of Object.keys(state.tables) as TableKey[]) tables[key] = sanitizeRows(key, state.tables[key]);

  return {
    saved_at: savedAt,
    month_label: monthLabel(),
    settings: { ...state.settings },
    gross_breakdown_optional: {
      taxes: num(d.taxes),
      retirement_employee: num(d.retirement),
      company_match: num(d.match),
      benefits: num(d.benefits),
      other_ssi: num(d.otherSsi),
    },
    monthly_cash_flow: {
      total_income_entered: metrics.totalIncome,
      net_income: metrics.netIncome,
      total_expenses: metrics.expensesTotal,
      left_over: metrics.remaining,
      paycheck_breakdown_enabled: state.useBreakdown,
    },
    tables,
  };
}
