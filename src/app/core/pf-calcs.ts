// Port of tools/pf_calcs.py. Pure functions so they are easy to test.
import { addMonths, monthYearShort, num } from './format';
import { DebtRow, PfState, Row } from './models';

export type PayoffStatus = 'paid_off' | 'no_payment' | 'non_amortizing' | 'too_long';

export interface PayoffEstimate {
  status: PayoffStatus;
  months: number | null;
  totalInterest: number | null;
  monthlyInterest: number;
  minPaymentToAmortize: number;
  reason: string | null;
}

/** Simple amortization loop: months to payoff and total interest. */
export function estimateDebtPayoff(balance: number, aprPct: number, payment: number, maxMonths = 600): PayoffEstimate {
  balance = num(balance);
  aprPct = num(aprPct);
  payment = num(payment);

  if (balance <= 0) {
    return { status: 'paid_off', months: 0, totalInterest: 0, monthlyInterest: 0, minPaymentToAmortize: 0, reason: null };
  }

  const r = Math.max(aprPct, 0) / 100 / 12;
  const monthlyInterest = r > 0 ? balance * r : 0;

  if (payment <= 0) {
    return {
      status: 'no_payment',
      months: null,
      totalInterest: null,
      monthlyInterest,
      minPaymentToAmortize: r > 0 ? monthlyInterest + 1 : 0,
      reason: 'No monthly payment entered.',
    };
  }

  if (r <= 0) {
    return {
      status: 'paid_off',
      months: Math.ceil(balance / payment),
      totalInterest: 0,
      monthlyInterest: 0,
      minPaymentToAmortize: 0,
      reason: null,
    };
  }

  if (payment <= monthlyInterest) {
    return {
      status: 'non_amortizing',
      months: null,
      totalInterest: null,
      monthlyInterest,
      minPaymentToAmortize: monthlyInterest + 1,
      reason: 'Payment is less than (or equal to) monthly interest, so the balance will grow.',
    };
  }

  let months = 0;
  let totalInterest = 0;
  let b = balance;
  while (b > 0 && months < maxMonths) {
    const interest = b * r;
    b -= payment - interest;
    totalInterest += interest;
    months++;
  }

  if (b > 0) {
    return {
      status: 'too_long',
      months: null,
      totalInterest,
      monthlyInterest,
      minPaymentToAmortize: monthlyInterest + 1,
      reason: `Not paid off within ${maxMonths} months.`,
    };
  }

  return { status: 'paid_off', months, totalInterest, monthlyInterest, minPaymentToAmortize: monthlyInterest + 1, reason: null };
}

export interface DebtPayoffRow extends PayoffEstimate {
  debt: string;
  balance: number;
  aprPct: number;
  payment: number;
  years: number | null;
  payoffDate: string | null;
}

export interface Metrics {
  totalIncome: number;
  netIncome: number;
  manualDeductionsTotal: number;

  fixedTotal: number;
  essentialTotal: number;
  nonessentialTotal: number;
  expensesTotal: number;

  savingTotal: number;
  investingTotal: number;
  investingCashflow: number;
  investingDisplay: number;

  totalMonthlyDebtPayments: number;
  totalOutflow: number;
  remaining: number;
  hasDebt: boolean;

  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;

  employeeRetirement: number;
  companyMatch: number;
  totalRetirementContrib: number;
  investingRateOfGross: number | null;
  investingRateOfNet: number | null;

  emergencyMinimumMonthly: number;

  needsPct: number | null;
  wantsPct: number | null;
  saveInvestPct: number | null;
  unallocatedPct: number | null;

  totalDebtBalance: number;
  debtWeightedApr: number | null;
  debtPayoffRows: DebtPayoffRow[];
  debtHasNonAmortizing: boolean;
  debtOverallMonths: number | null;
  debtOverallInterest: number | null;
  debtOverallPayoffDate: string | null;
  debtBurdenPct: number | null;
}

export const sumCol = (rows: Row[] | readonly object[], col: string) =>
  (rows as Row[]).reduce((t, r) => t + num(r[col]), 0);

export function computeMetrics(state: PfState, today = new Date()): Metrics {
  const t = state.tables;
  const d = state.deductions;
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const totalIncome = sumCol(t.income, 'Monthly Amount');
  const manualDeductionsTotal = num(d.taxes) + num(d.retirement) + num(d.benefits) + num(d.otherSsi);
  const netIncome = state.useBreakdown ? totalIncome - manualDeductionsTotal : totalIncome;

  const fixedTotal = sumCol(t.fixed_expenses, 'Monthly Amount');
  const essentialTotal = sumCol(t.essential_expenses, 'Monthly Amount');
  const nonessentialTotal = sumCol(t.nonessential_expenses, 'Monthly Amount');
  const expensesTotal = fixedTotal + essentialTotal + nonessentialTotal;

  const savingTotal = sumCol(t.saving, 'Monthly Amount');
  const investingTotal = sumCol(t.investing, 'Monthly Amount');
  const investingCashflow = investingTotal;
  // With the breakdown off, its fields are hidden, so they shouldn't count anywhere.
  // (The Streamlit app got the same result by zeroing them when you saved with the toggle off.)
  const employeeRetirement = state.useBreakdown ? num(d.retirement) : 0;
  const companyMatch = state.useBreakdown ? num(d.match) : 0;
  const investingDisplay = investingTotal + employeeRetirement + companyMatch;

  const totalMonthlyDebtPayments = sumCol(t.debt_details, 'Monthly Payment');
  const totalOutflow = expensesTotal + savingTotal + investingCashflow + totalMonthlyDebtPayments;
  const remaining = netIncome - totalOutflow;

  const totalAssets = sumCol(t.assets, 'Value');
  const totalLiabilities = sumCol(t.liabilities, 'Value');

  const emergencyMinimumMonthly = fixedTotal + essentialTotal + totalMonthlyDebtPayments;

  let needsPct: number | null = null;
  let wantsPct: number | null = null;
  let saveInvestPct: number | null = null;
  let unallocatedPct: number | null = null;
  if (netIncome > 0) {
    needsPct = (emergencyMinimumMonthly / netIncome) * 100;
    wantsPct = (nonessentialTotal / netIncome) * 100;
    saveInvestPct = ((savingTotal + investingCashflow) / netIncome) * 100;
    unallocatedPct = Math.max(0, 100 - (needsPct + wantsPct + saveInvestPct));
  }

  // ---- Debt payoff ----
  const totalDebtBalance = sumCol(t.debt_details, 'Balance');
  let debtWeightedApr: number | null = null;
  if (totalDebtBalance > 0) {
    debtWeightedApr = t.debt_details.reduce((s, r) => s + num(r.Balance) * num(r['APR %']), 0) / totalDebtBalance;
  }

  const fmtPayoff = (months: number | null) =>
    months == null ? null : months === 0 ? 'Now' : monthYearShort(addMonths(todayMidnight, months));

  let hasNonAmortizing = false;
  const debtPayoffRows: DebtPayoffRow[] = [];
  for (const row of t.debt_details as DebtRow[]) {
    const bal = num(row.Balance);
    if (bal <= 0) continue;
    const apr = num(row['APR %']);
    const pay = num(row['Monthly Payment']);
    const est = estimateDebtPayoff(bal, apr, pay);
    if (est.status !== 'paid_off') hasNonAmortizing = true;
    debtPayoffRows.push({
      ...est,
      debt: String(row.Debt ?? '').trim() || 'Debt',
      balance: bal,
      aprPct: apr,
      payment: pay,
      years: est.months != null ? est.months / 12 : null,
      payoffDate: fmtPayoff(est.months),
    });
  }

  let debtOverallMonths: number | null = null;
  let debtOverallInterest: number | null = null;
  let debtOverallPayoffDate: string | null = null;
  if (!hasNonAmortizing && totalDebtBalance > 0 && totalMonthlyDebtPayments > 0 && debtWeightedApr != null) {
    const overall = estimateDebtPayoff(totalDebtBalance, debtWeightedApr, totalMonthlyDebtPayments);
    if (overall.status === 'paid_off') {
      debtOverallMonths = overall.months;
      debtOverallInterest = overall.totalInterest;
      debtOverallPayoffDate = overall.months != null ? monthYearShort(addMonths(todayMidnight, overall.months)) : null;
    }
  }

  return {
    totalIncome,
    netIncome,
    manualDeductionsTotal,
    fixedTotal,
    essentialTotal,
    nonessentialTotal,
    expensesTotal,
    savingTotal,
    investingTotal,
    investingCashflow,
    investingDisplay,
    totalMonthlyDebtPayments,
    totalOutflow,
    remaining,
    hasDebt: totalMonthlyDebtPayments > 0,
    totalAssets,
    totalLiabilities,
    netWorth: totalAssets - totalLiabilities,
    employeeRetirement,
    companyMatch,
    totalRetirementContrib: employeeRetirement + companyMatch,
    investingRateOfGross: totalIncome > 0 ? (investingDisplay / totalIncome) * 100 : null,
    investingRateOfNet: netIncome > 0 ? (investingDisplay / netIncome) * 100 : null,
    emergencyMinimumMonthly,
    needsPct,
    wantsPct,
    saveInvestPct,
    unallocatedPct,
    totalDebtBalance,
    debtWeightedApr,
    debtPayoffRows,
    debtHasNonAmortizing: hasNonAmortizing,
    debtOverallMonths,
    debtOverallInterest,
    debtOverallPayoffDate,
    debtBurdenPct: netIncome > 0 && totalMonthlyDebtPayments > 0 ? (totalMonthlyDebtPayments / netIncome) * 100 : null,
  };
}

/** Same test the Streamlit summary used to decide whether to show the welcome card. */
export function isEmptyState(m: Metrics): boolean {
  return (
    m.totalIncome <= 0 &&
    m.expensesTotal <= 0 &&
    m.savingTotal <= 0 &&
    m.investingTotal <= 0 &&
    m.totalAssets <= 0 &&
    m.totalLiabilities <= 0 &&
    m.totalMonthlyDebtPayments <= 0
  );
}
