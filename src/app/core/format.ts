const money2 = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const money0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

/** $1,234.56 */
export function money(x: number | null | undefined): string {
  return money2.format(Number(x) || 0);
}

/** $1,235 */
export function money0f(x: number | null | undefined): string {
  return money0.format(Number(x) || 0);
}

/** 12.3% or a dash when there is nothing to divide by. */
export function pct(x: number | null | undefined): string {
  return x == null ? '—' : `${x.toFixed(1)}%`;
}

export function num(x: unknown): number {
  const n = typeof x === 'number' ? x : parseFloat(String(x ?? ''));
  return Number.isFinite(n) ? n : 0;
}

/** Adds whole months, clamping the day like Python's month math (Jan 31 + 1 = Feb 28). */
export function addMonths(d: Date, months: number): Date {
  const y = d.getFullYear();
  const m = d.getMonth() + months;
  const target = new Date(y, m, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), last));
  return target;
}

/** "Mar 2031" */
export function monthYearShort(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

/** "March 2031" */
export function monthYearLong(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Parses YYYY-MM-DD as a local date (new Date('2026-01-01') would be UTC midnight). */
export function parseIsoDate(s: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
