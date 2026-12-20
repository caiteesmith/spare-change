import { describe, expect, it } from 'vitest';
import { computeMetrics, estimateDebtPayoff, isEmptyState } from './pf-calcs';
import { payloadToState, stateToPayload } from './pf-payload';
import { defaultPfState, PfState } from './models';

function withNumbers(): PfState {
  const s = defaultPfState();
  s.tables.income = [{ Source: 'Paycheck', 'Monthly Amount': 5000, Notes: '' }];
  s.tables.fixed_expenses = [{ Expense: 'Rent', 'Monthly Amount': 1800, Notes: '' }];
  s.tables.essential_expenses = [{ Expense: 'Groceries', 'Monthly Amount': 500, Notes: '' }];
  s.tables.nonessential_expenses = [{ Expense: 'Dining out', 'Monthly Amount': 300, Notes: '' }];
  s.tables.saving = [{ Bucket: 'Emergency fund', 'Monthly Amount': 400, Notes: '' }];
  s.tables.investing = [{ Bucket: 'Roth IRA', 'Monthly Amount': 300, Notes: '' }];
  s.tables.debt_details = [
    { Debt: 'Card', Balance: 3000, 'APR %': 24, 'Monthly Payment': 150, Notes: '' },
    { Debt: 'Car', Balance: 12000, 'APR %': 6, 'Monthly Payment': 350, Notes: '' },
  ];
  s.tables.assets = [{ Asset: 'Checking', Value: 8000, Notes: '' }];
  s.tables.liabilities = [{ Liability: 'Car loan', Value: 12000, Notes: '' }];
  return s;
}

describe('computeMetrics', () => {
  it('starts empty', () => {
    expect(isEmptyState(computeMetrics(defaultPfState()))).toBe(true);
  });

  it('totals cash flow the way the Streamlit app did', () => {
    const m = computeMetrics(withNumbers(), new Date(2026, 11, 20));
    expect(m.expensesTotal).toBe(2600);
    expect(m.totalMonthlyDebtPayments).toBe(500);
    expect(m.totalOutflow).toBe(2600 + 400 + 300 + 500);
    expect(m.remaining).toBe(1200);
    expect(m.emergencyMinimumMonthly).toBe(1800 + 500 + 500);
    expect(m.netWorth).toBe(-4000);
    expect(m.needsPct).toBeCloseTo(56);
    expect(m.wantsPct).toBeCloseTo(6);
    expect(m.saveInvestPct).toBeCloseTo(14);
    expect(m.unallocatedPct).toBeCloseTo(24);
    expect(m.debtBurdenPct).toBeCloseTo(10);
    expect(m.debtPayoffRows).toHaveLength(2);
    expect(m.debtHasNonAmortizing).toBe(false);
    expect(m.debtOverallPayoffDate).toMatch(/\w{3} \d{4}/);
  });

  it('subtracts deductions only when the paycheck breakdown is on', () => {
    const s = withNumbers();
    s.deductions = { taxes: 900, retirement: 300, match: 150, benefits: 100, otherSsi: 0 };
    expect(computeMetrics(s).netIncome).toBe(5000);
    expect(computeMetrics(s).investingDisplay).toBe(300);
    s.useBreakdown = true;
    const m = computeMetrics(s);
    expect(m.netIncome).toBe(3700);
    expect(m.investingDisplay).toBe(750);
    expect(m.investingRateOfGross).toBeCloseTo(15);
  });

  it('flags a payment that never covers interest', () => {
    const s = withNumbers();
    s.tables.debt_details[0]['Monthly Payment'] = 50; // interest is $60/mo
    const m = computeMetrics(s);
    expect(m.debtHasNonAmortizing).toBe(true);
    expect(m.debtOverallPayoffDate).toBeNull();
    expect(m.debtPayoffRows[0].status).toBe('non_amortizing');
    expect(m.debtPayoffRows[0].minPaymentToAmortize).toBeCloseTo(61);
  });
});

describe('estimateDebtPayoff', () => {
  it('handles zero interest', () => {
    expect(estimateDebtPayoff(1000, 0, 300)).toMatchObject({ status: 'paid_off', months: 4, totalInterest: 0 });
  });
  it('reports missing payments', () => {
    expect(estimateDebtPayoff(1000, 12, 0).status).toBe('no_payment');
  });
});

describe('payload round trip', () => {
  it('saves and loads the same numbers, in the old Supabase shape', () => {
    const s = withNumbers();
    s.useBreakdown = true;
    s.deductions.taxes = 700;
    const payload = stateToPayload(s, computeMetrics(s));
    expect(payload.tables?.debt_details?.[0]).toEqual({ Debt: 'Card', Balance: 3000, 'APR %': 24, 'Monthly Payment': 150, Notes: '' });
    expect(payload.gross_breakdown_optional?.taxes).toBe(700);
    expect(payload.monthly_cash_flow?.paycheck_breakdown_enabled).toBe(true);

    const back = payloadToState(JSON.parse(JSON.stringify(payload)));
    expect(back.tables).toEqual(s.tables);
    expect(back.deductions).toEqual(s.deductions);
    expect(back.useBreakdown).toBe(true);
  });

  it('cleans up rows saved by the old data editor', () => {
    const back = payloadToState({
      tables: { income: [{ Source: 'Job', 'Monthly Amount': '4200.5' as unknown as number, _index: 3 }] },
    });
    expect(back.tables.income).toEqual([{ Source: 'Job', 'Monthly Amount': 4200.5, Notes: '' }]);
  });
});
