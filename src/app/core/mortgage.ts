// Port of the math in tools/mortgage_payoff.py.
import { addMonths } from './format';

/**
 * Rounds to cents the way Python's round(x, 2) does: by the exact value of the double,
 * with exact ties going to the even cent. toFixed already uses the exact value but rounds
 * ties up. A double sits exactly on a half cent only when it ends in .125, .375, .625 or
 * .875, i.e. when x * 8 (an exact operation) is an odd integer.
 */
export function round2(x: number): number {
  const eighths = x * 8;
  if (Number.isInteger(eighths) && eighths % 2 !== 0) {
    const floor = Math.floor(x * 100); // exact: x is k + n/8
    return (floor % 2 === 0 ? floor : floor + 1) / 100;
  }
  return Number(x.toFixed(2));
}

export function ceilCents(x: number): number {
  return Math.ceil(x * 100 - 1e-9) / 100;
}

/** Standard fixed-rate payment for principal + interest. */
export function monthlyPayment(principal: number, aprPct: number, termYears: number): number {
  if (principal <= 0) return 0;
  const r = aprPct / 100 / 12;
  const n = Math.trunc(termYears * 12);
  if (n <= 0) return 0;
  if (r <= 0) return principal / n;
  const pow = (1 + r) ** n;
  return (principal * r * pow) / (pow - 1);
}

export interface ScheduleRow {
  n: number;
  date: Date;
  beginning: number;
  payment: number;
  extra: number;
  interest: number;
  principal: number;
  ending: number;
  cumulativeInterest: number;
}

export interface MortgageResult {
  schedule: ScheduleRow[];
  payoffDate: Date | null;
  months: number;
  totalInterest: number;
  totalPaid: number;
}

export interface ScheduleInput {
  principal: number;
  aprPct: number;
  monthlyPayment: number;
  startDate: Date;
  extraMonthly?: number;
  extraOneTime?: number;
  /** 0-based: 0 is the first payment month. */
  extraOneTimeMonthIndex?: number;
  maxMonths?: number;
}

export class MortgageInputError extends Error {}

export function buildAmortizationSchedule(input: ScheduleInput): MortgageResult {
  let bal = input.principal;
  const pay = input.monthlyPayment;
  const extraM = Math.max(0, input.extraMonthly ?? 0);
  const oneTime = Math.max(0, input.extraOneTime ?? 0);
  const oneTimeIdx = Math.trunc(input.extraOneTimeMonthIndex ?? 0);
  const maxMonths = input.maxMonths ?? 1200;

  if (bal <= 0) return { schedule: [], payoffDate: null, months: 0, totalInterest: 0, totalPaid: 0 };

  const r = input.aprPct / 100 / 12;
  const EPS = 0.01;
  if (pay <= 0) throw new MortgageInputError('Monthly payment must be greater than $0.');
  if (r > 0 && pay <= bal * r) {
    throw new MortgageInputError(
      'Your monthly payment is not enough to cover monthly interest. Increase the payment (or check the APR/principal).',
    );
  }

  const schedule: ScheduleRow[] = [];
  let cum = 0;
  let payoffDate: Date | null = null;

  for (let i = 0; i < maxMonths; i++) {
    if (bal <= EPS) break;
    const date = addMonths(input.startDate, i);
    const beg = round2(bal);
    const interest = r > 0 ? round2(beg * r) : 0;
    const due = round2(beg + interest);
    const basePayment = Math.min(round2(pay), due);
    const extraThisMonth = round2(extraM + (i === oneTimeIdx ? oneTime : 0));
    let totalPayment = Math.min(round2(basePayment + extraThisMonth), due);
    let principal = round2(Math.max(0, totalPayment - interest));
    let end = round2(Math.max(0, beg - principal));

    if (end <= EPS) {
      principal = round2(beg);
      totalPayment = round2(interest + principal);
      end = 0;
    }

    cum += interest;
    schedule.push({
      n: i + 1,
      date,
      beginning: beg,
      payment: basePayment,
      extra: Math.max(0, totalPayment - basePayment),
      interest,
      principal,
      ending: end,
      cumulativeInterest: cum,
    });

    bal = end;
    if (bal <= EPS && payoffDate == null) payoffDate = date;
  }

  return {
    schedule,
    payoffDate,
    months: schedule.length,
    totalInterest: schedule.reduce((s, r) => s + r.interest, 0),
    totalPaid: schedule.reduce((s, r) => s + r.payment + r.extra, 0),
  };
}

/** First month the balance reaches 80% of the purchase price, when PMI usually comes off. */
export function pmiDropRow(schedule: ScheduleRow[], purchasePrice: number): ScheduleRow | null {
  if (purchasePrice <= 0) return null;
  const threshold = purchasePrice * 0.8;
  return schedule.find((r) => r.ending <= threshold) ?? null;
}
