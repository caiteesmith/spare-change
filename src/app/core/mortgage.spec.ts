import { describe, expect, it } from 'vitest';
import { buildAmortizationSchedule, ceilCents, MortgageInputError, monthlyPayment, pmiDropRow, round2 } from './mortgage';

describe('round2', () => {
  it('matches Python round() on exact ties and float noise', () => {
    expect(round2(0.125)).toBe(0.12);
    expect(round2(0.375)).toBe(0.38);
    expect(round2(2.675)).toBe(2.67); // 2.675 is really 2.67499999...
    expect(round2(1.005)).toBe(1); // likewise
    expect(round2(-0.125)).toBe(-0.12);
    expect(round2(0.625)).toBe(0.62);
    expect(round2(0.875)).toBe(0.88);
  });
});

describe('mortgage schedule', () => {
  const start = new Date(2026, 0, 1);

  it('computes the standard payment', () => {
    expect(ceilCents(monthlyPayment(422000, 6.625, 30))).toBe(2702.12);
  });

  it('pays off on schedule with no extra', () => {
    const pay = ceilCents(monthlyPayment(300000, 6, 30));
    const r = buildAmortizationSchedule({ principal: 300000, aprPct: 6, monthlyPayment: pay, startDate: start });
    expect(r.months).toBe(360);
    expect(r.schedule.at(-1)!.ending).toBe(0);
    expect(r.payoffDate).toEqual(new Date(2055, 11, 1));
  });

  it('saves time and interest with extra payments', () => {
    const pay = ceilCents(monthlyPayment(300000, 6, 30));
    const base = buildAmortizationSchedule({ principal: 300000, aprPct: 6, monthlyPayment: pay, startDate: start });
    const extra = buildAmortizationSchedule({ principal: 300000, aprPct: 6, monthlyPayment: pay, startDate: start, extraMonthly: 200 });
    expect(extra.months).toBeLessThan(base.months);
    expect(extra.totalInterest).toBeLessThan(base.totalInterest);
  });

  it('refuses a payment that does not cover interest', () => {
    expect(() => buildAmortizationSchedule({ principal: 300000, aprPct: 6, monthlyPayment: 1000, startDate: start })).toThrow(MortgageInputError);
  });

  it('finds the 80% LTV month for PMI', () => {
    const pay = ceilCents(monthlyPayment(380000, 6.5, 30));
    const r = buildAmortizationSchedule({ principal: 380000, aprPct: 6.5, monthlyPayment: pay, startDate: start });
    const row = pmiDropRow(r.schedule, 400000)!;
    expect(row.ending).toBeLessThanOrEqual(320000);
    expect(r.schedule[row.n - 2].ending).toBeGreaterThan(320000);
  });
});
