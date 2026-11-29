const { eachDay, previousPeriod, resolveDateRange } = require('../src/utils/dateRange');
const { percentage, percentChange } = require('../src/utils/metrics');
const { HttpError } = require('../src/utils/httpError');

describe('percentChange (% change vs previous period)', () => {
  it('computes growth', () => {
    expect(percentChange(120, 100)).toBe(20);
  });

  it('computes decline', () => {
    expect(percentChange(85, 100)).toBe(-15);
  });

  it('rounds to one decimal place', () => {
    expect(percentChange(2, 3)).toBe(-33.3);
    expect(percentChange(10, 3)).toBe(233.3);
  });

  it('returns 0 when both periods are zero', () => {
    expect(percentChange(0, 0)).toBe(0);
  });

  it('returns null (undefined growth) when previous is zero and current is not', () => {
    expect(percentChange(5, 0)).toBeNull();
  });

  it('returns -100 when the current period drops to zero', () => {
    expect(percentChange(0, 40)).toBe(-100);
  });

  it('handles money values', () => {
    expect(percentChange(56523.56, 50467.46)).toBe(12);
  });

  it('returns null for non-numeric input', () => {
    expect(percentChange(NaN, 10)).toBeNull();
  });
});

describe('percentage', () => {
  it('returns share of total, 0 for empty total', () => {
    expect(percentage(69, 100)).toBe(69);
    expect(percentage(1, 3)).toBe(33.3);
    expect(percentage(5, 0)).toBe(0);
  });
});

describe('date ranges', () => {
  const now = new Date('2026-11-29T10:00:00Z');

  it('previous period has the same length and ends the day before `from`', () => {
    const r = resolveDateRange('2026-05-25', '2026-05-31', now); // 7 days
    expect(r.days).toBe(7);
    expect(previousPeriod(r)).toMatchObject({ from: '2026-05-18', to: '2026-05-24', days: 7 });
  });

  it('defaults to the last 30 days ending today', () => {
    const r = resolveDateRange(undefined, undefined, now);
    expect(r).toMatchObject({ from: '2026-10-31', to: '2026-11-29', days: 30 });
    expect(eachDay(r)).toHaveLength(30);
  });

  it('supports a single-day range', () => {
    const r = resolveDateRange('2026-11-01', '2026-11-01', now);
    expect(r.days).toBe(1);
    expect(previousPeriod(r)).toMatchObject({ from: '2026-10-31', to: '2026-10-31' });
  });

  it.each([
    ['2026-13-01', '2026-12-01'],
    ['2026-02-30', '2026-03-01'],
    ['not-a-date', '2026-03-01'],
  ])('rejects invalid dates (%s → %s)', (from, to) => {
    expect(() => resolveDateRange(from, to, now)).toThrow(HttpError);
  });

  it('rejects from after to', () => {
    expect(() => resolveDateRange('2026-11-10', '2026-11-01', now)).toThrow(/must be on or before/);
  });

  it('rejects ranges longer than a year', () => {
    expect(() => resolveDateRange('2024-01-01', '2026-01-01', now)).toThrow(/too large/);
  });
});
