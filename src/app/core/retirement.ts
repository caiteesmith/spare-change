// Retirement projection.
//
// Everything is simulated month by month in today's dollars (real terms), so a result like
// "$4,200 a month" buys what $4,200 buys now. Nominal returns are converted with the exact
// Fisher relation, (1 + nominal) / (1 + inflation) - 1, not by subtracting percentages.
//
// Timing conventions (stated so the tests can check them):
// - While working, each month's balance grows first and the month's contribution lands at the end.
// - Contributions step up once a year by the contribution growth rate (raises), in real terms.
// - In retirement, each month's withdrawal comes out at the start of the month and the rest grows.
// - Social Security starts at its own age (it may be before or after retirement); other income
//   such as a pension starts at retirement. Both are entered in today's dollars, after tax.
// - Withdrawals from savings are grossed up for tax: to spend $X you withdraw X / (1 - tax).

export interface RetirementInputs {
  currentAge: number;
  retireAge: number;
  planToAge: number;
  currentBalance: number;
  /** Your monthly contributions, today's dollars. */
  monthlyContribution: number;
  /** Employer match, monthly, today's dollars. */
  employerMatch: number;
  /** How fast contributions grow each year (raises), nominal %. */
  contributionGrowthPct: number;
  /** Expected yearly return while working, nominal %. */
  returnPct: number;
  /** Expected yearly return in retirement, nominal %. */
  retiredReturnPct: number;
  inflationPct: number;
  /** Today's monthly take-home pay. */
  currentIncome: number;
  /** Share of today's take-home to live on in retirement, %. */
  replacementPct: number;
  /** Effective tax rate on money withdrawn from savings, %. */
  withdrawalTaxPct: number;
  /** Estimated Social Security, monthly, today's dollars. */
  socialSecurity: number;
  socialSecurityAge: number;
  /** Pension, rental or part-time income in retirement, monthly, today's dollars. */
  otherIncome: number;
}

export class RetirementInputError extends Error {}

export interface YearPoint {
  age: number;
  /** Balance at the start of this age, today's dollars. */
  balance: number;
  /** Starting balance plus everything contributed so far, today's dollars. */
  contributed: number;
}

export interface RetirementResult {
  yearsToRetire: number;
  yearsInRetirement: number;
  /** Projected balance on the retirement date, today's dollars. */
  balanceAtRetirement: number;
  /** The same balance in the dollars of that future year. */
  balanceAtRetirementNominal: number;
  /** Starting balance plus all contributions (yours and match), today's dollars. */
  totalContributed: number;
  growth: number;
  /** Monthly spending the plan aims for, today's dollars. */
  targetIncome: number;
  /** The most you could spend each month and still last to planToAge, today's dollars. */
  sustainableIncome: number;
  /** Balance needed at retirement to fund the target to planToAge, today's dollars. */
  neededAtRetirement: number;
  /** Extra monthly contribution needed from today (growing like your contributions), today's dollars. 0 when on track. */
  extraMonthlyNeeded: number;
  /** Age when the money runs out at the target, or null if it lasts to planToAge. */
  runsOutAge: number | null;
  /** Money left at planToAge spending the target, today's dollars (0 when it runs out). */
  leftAtEnd: number;
  onTrack: boolean;
  /** Year-by-year balance at the target spending, for the chart. */
  path: YearPoint[];
}

/** Monthly rate equivalent to a yearly real return. */
export function monthlyRealRate(nominalPct: number, inflationPct: number): number {
  const real = (1 + nominalPct / 100) / (1 + inflationPct / 100) - 1;
  return Math.pow(1 + real, 1 / 12) - 1;
}

function check(i: RetirementInputs) {
  const whole = (n: number) => Number.isFinite(n) && Math.round(n) === n;
  if (!whole(i.currentAge) || !whole(i.retireAge) || !whole(i.planToAge)) throw new RetirementInputError('Ages need to be whole numbers.');
  if (i.currentAge < 16 || i.currentAge > 100) throw new RetirementInputError('Enter a current age between 16 and 100.');
  if (i.retireAge < i.currentAge) throw new RetirementInputError('Retirement age can’t be before your current age.');
  if (i.planToAge <= i.retireAge) throw new RetirementInputError('Plan-to age needs to be after your retirement age.');
  if (i.planToAge > 120) throw new RetirementInputError('Plan-to age needs to be 120 or less.');
  if (i.withdrawalTaxPct < 0 || i.withdrawalTaxPct >= 100) throw new RetirementInputError('Tax on withdrawals needs to be between 0% and 99%.');
  if (i.inflationPct <= -100 || i.returnPct <= -100 || i.retiredReturnPct <= -100) throw new RetirementInputError('Rates need to be above -100%.');
  for (const k of ['currentBalance', 'monthlyContribution', 'employerMatch', 'currentIncome', 'socialSecurity', 'otherIncome'] as const) {
    if (!(i[k] >= 0)) throw new RetirementInputError('Dollar amounts can’t be negative.');
  }
}

/** Contribution in month m (0-based) of a $1/month stream that steps up yearly by gReal. */
function stream(m: number, gReal: number) {
  return Math.pow(1 + gReal, Math.floor(m / 12));
}

/** Balance at retirement from the working years, plus the year-by-year path. */
function accumulate(i: RetirementInputs, extra = 0) {
  const r = monthlyRealRate(i.returnPct, i.inflationPct);
  const gReal = (1 + i.contributionGrowthPct / 100) / (1 + i.inflationPct / 100) - 1;
  const months = (i.retireAge - i.currentAge) * 12;
  const base = i.monthlyContribution + i.employerMatch + extra;
  let bal = i.currentBalance;
  let contributed = i.currentBalance;
  const path: YearPoint[] = [];
  for (let m = 0; m < months; m++) {
    if (m % 12 === 0) path.push({ age: i.currentAge + m / 12, balance: bal, contributed });
    const c = base * stream(m, gReal);
    bal = bal * (1 + r) + c;
    contributed += c;
  }
  return { balance: bal, contributed, path };
}

/** Future value at retirement of $1/month starting now and growing like contributions. */
function streamFactor(i: RetirementInputs) {
  const r = monthlyRealRate(i.returnPct, i.inflationPct);
  const gReal = (1 + i.contributionGrowthPct / 100) / (1 + i.inflationPct / 100) - 1;
  const months = (i.retireAge - i.currentAge) * 12;
  let f = 0;
  for (let m = 0; m < months; m++) f = f * (1 + r) + stream(m, gReal);
  return f;
}

/** Gross monthly withdrawals needed in each retirement month to spend `spend`. */
function withdrawals(i: RetirementInputs, spend: number): number[] {
  const months = (i.planToAge - i.retireAge) * 12;
  const keep = 1 - i.withdrawalTaxPct / 100;
  const out: number[] = [];
  for (let j = 0; j < months; j++) {
    const age = i.retireAge + j / 12;
    const income = i.otherIncome + (age >= i.socialSecurityAge ? i.socialSecurity : 0);
    out.push(Math.max(0, spend - income) / keep);
  }
  return out;
}

/** Runs retirement month by month from `start`. Reports when it runs out and what's left. */
function drawDown(i: RetirementInputs, start: number, spend: number) {
  const r = monthlyRealRate(i.retiredReturnPct, i.inflationPct);
  const w = withdrawals(i, spend);
  let bal = start;
  const path: YearPoint[] = [];
  let runsOutAge: number | null = null;
  for (let j = 0; j < w.length; j++) {
    if (j % 12 === 0) path.push({ age: i.retireAge + j / 12, balance: Math.max(0, bal), contributed: 0 });
    bal -= w[j];
    // Half a cent of slack so floating-point dust doesn't count as running out.
    if (bal < -0.005 && runsOutAge === null) runsOutAge = i.retireAge + j / 12;
    bal = bal > 0 ? bal * (1 + r) : bal;
  }
  path.push({ age: i.planToAge, balance: Math.max(0, bal), contributed: 0 });
  return { left: Math.max(0, bal), runsOutAge, path };
}

/** Present value at retirement of the withdrawals needed to spend `spend` until planToAge. */
function neededFor(i: RetirementInputs, spend: number) {
  const r = monthlyRealRate(i.retiredReturnPct, i.inflationPct);
  return withdrawals(i, spend).reduce((sum, w, j) => sum + w / Math.pow(1 + r, j), 0);
}

export function projectRetirement(i: RetirementInputs): RetirementResult {
  check(i);
  const acc = accumulate(i);
  const target = (i.currentIncome * i.replacementPct) / 100;
  const needed = neededFor(i, target);
  const dd = drawDown(i, acc.balance, target);

  // Largest spending the balance supports: needed() rises with spending, so bisect on it.
  let lo = 0;
  let hi = Math.max(1, target);
  while (neededFor(i, hi) <= acc.balance && hi < 1e9) hi *= 2;
  for (let k = 0; k < 80; k++) {
    const mid = (lo + hi) / 2;
    if (neededFor(i, mid) <= acc.balance) lo = mid;
    else hi = mid;
  }

  const gap = needed - acc.balance;
  const factor = streamFactor(i);
  // With no working years left, contributions can't close a gap.
  const extra = gap <= 0 ? 0 : factor > 0 ? gap / factor : Infinity;

  const years = i.retireAge - i.currentAge;
  return {
    yearsToRetire: years,
    yearsInRetirement: i.planToAge - i.retireAge,
    balanceAtRetirement: acc.balance,
    balanceAtRetirementNominal: acc.balance * Math.pow(1 + i.inflationPct / 100, years),
    totalContributed: acc.contributed,
    growth: acc.balance - acc.contributed,
    targetIncome: target,
    sustainableIncome: lo,
    neededAtRetirement: needed,
    extraMonthlyNeeded: extra,
    runsOutAge: dd.runsOutAge,
    leftAtEnd: dd.left,
    onTrack: gap <= 1e-6,
    path: [...acc.path, ...dd.path.map((p) => ({ ...p, contributed: acc.contributed }))],
  };
}

/** Same plan with only the retirement age changed; out-of-range ages return null. */
export function projectAt(i: RetirementInputs, retireAge: number): RetirementResult | null {
  if (retireAge < i.currentAge || retireAge >= i.planToAge) return null;
  try {
    return projectRetirement({ ...i, retireAge });
  } catch {
    return null;
  }
}

// Exposed for tests.
export const _internal = { accumulate, drawDown, neededFor, streamFactor };
