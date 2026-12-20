import { describe, expect, it } from 'vitest';
import { _internal, monthlyRealRate, projectRetirement, RetirementInputError, RetirementInputs } from './retirement';

const base: RetirementInputs = {
  currentAge: 35,
  retireAge: 65,
  planToAge: 95,
  currentBalance: 50000,
  monthlyContribution: 500,
  employerMatch: 0,
  contributionGrowthPct: 0,
  returnPct: 0,
  retiredReturnPct: 0,
  inflationPct: 0,
  currentIncome: 5000,
  replacementPct: 100,
  withdrawalTaxPct: 0,
  socialSecurity: 0,
  socialSecurityAge: 67,
  otherIncome: 0,
};

describe('retirement projection', () => {
  it('with no growth, the balance is just what goes in', () => {
    const r = projectRetirement(base);
    expect(r.balanceAtRetirement).toBeCloseTo(50000 + 500 * 12 * 30, 6);
    expect(r.growth).toBeCloseTo(0, 6);
  });

  it('matches the closed-form future value of a level monthly deposit', () => {
    // Contributions that rise with inflation are level in today's dollars.
    const i = { ...base, returnPct: 7, inflationPct: 2.5, contributionGrowthPct: 2.5 };
    const r = monthlyRealRate(7, 2.5);
    const n = 360;
    const fv = 50000 * (1 + r) ** n + (500 * ((1 + r) ** n - 1)) / r;
    expect(projectRetirement(i).balanceAtRetirement).toBeCloseTo(fv, 4);
  });

  it('uses the exact real rate, not return minus inflation', () => {
    const real = (1.07 / 1.03) - 1;
    expect((1 + monthlyRealRate(7, 3)) ** 12 - 1).toBeCloseTo(real, 12);
  });

  it('steps contributions up once a year by the real raise', () => {
    // 10% raises, 0% inflation and return: year k contributes 100 * 12 * 1.1^k.
    const i = { ...base, currentAge: 60, retireAge: 63, currentBalance: 0, monthlyContribution: 100, contributionGrowthPct: 10 };
    const expected = 1200 * (1 + 1.1 + 1.21);
    expect(projectRetirement(i).balanceAtRetirement).toBeCloseTo(expected, 6);
  });

  it('needs target x months, grossed up for tax, with no growth', () => {
    const i = { ...base, withdrawalTaxPct: 20 };
    expect(projectRetirement(i).neededAtRetirement).toBeCloseTo((5000 / 0.8) * 360, 4);
  });

  it('Social Security starting after retirement leaves a gap the savings must cover', () => {
    const i = { ...base, socialSecurity: 2000, socialSecurityAge: 67 };
    // 24 months at the full 5000, then 336 months at 3000.
    expect(projectRetirement(i).neededAtRetirement).toBeCloseTo(24 * 5000 + 336 * 3000, 4);
  });

  it('the extra contribution it suggests lands exactly on the target', () => {
    const i = { ...base, returnPct: 7, retiredReturnPct: 5, inflationPct: 3, contributionGrowthPct: 3, withdrawalTaxPct: 12, socialSecurity: 1800 };
    const r = projectRetirement(i);
    expect(r.onTrack).toBe(false);
    const withExtra = _internal.accumulate(i, r.extraMonthlyNeeded).balance;
    expect(withExtra).toBeCloseTo(r.neededAtRetirement, 2);
    const end = _internal.drawDown(i, withExtra, r.targetIncome);
    expect(end.runsOutAge).toBeNull();
    expect(end.left).toBeLessThan(1);
  });

  it('sustainable income spends the balance down to about zero by the plan-to age', () => {
    const i = { ...base, returnPct: 6, retiredReturnPct: 4, inflationPct: 3, withdrawalTaxPct: 10, socialSecurity: 1500, socialSecurityAge: 70 };
    const r = projectRetirement(i);
    expect(_internal.neededFor(i, r.sustainableIncome)).toBeCloseTo(r.balanceAtRetirement, 2);
    const dd = _internal.drawDown(i, r.balanceAtRetirement, r.sustainableIncome);
    expect(dd.left).toBeLessThan(1);
  });

  it('reports when the money runs out', () => {
    // 50,000 + 180,000 = 230,000 at 5,000 a month lasts 46 months.
    const r = projectRetirement(base);
    expect(r.runsOutAge).toBeCloseTo(65 + 46 / 12, 6);
    expect(r.leftAtEnd).toBe(0);
  });

  it('is on track when income covers the target without savings', () => {
    const r = projectRetirement({ ...base, socialSecurity: 3000, socialSecurityAge: 65, otherIncome: 2500 });
    expect(r.onTrack).toBe(true);
    expect(r.extraMonthlyNeeded).toBe(0);
    expect(r.runsOutAge).toBeNull();
  });

  it('rejects ages that do not make sense', () => {
    expect(() => projectRetirement({ ...base, retireAge: 30 })).toThrow(RetirementInputError);
    expect(() => projectRetirement({ ...base, planToAge: 65 })).toThrow(RetirementInputError);
  });
});
