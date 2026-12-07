import { describe, expect, it } from 'vitest';

import { buildWeeklyBars, monthWeekStarts, weeksToRequest } from './statistics-logic';

describe('monthWeekStarts', () => {
  it('lists 6 Mondays for November 2026, starting in October', () => {
    expect(monthWeekStarts(new Date('2026-11-12T10:00:00Z'))).toEqual([
      '2026-10-26',
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ]);
  });

  it('lists 5 Mondays for June 2026, which starts on a Monday', () => {
    const weeks = monthWeekStarts(new Date('2026-06-15T10:00:00Z'));
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toBe('2026-06-01');
    expect(weeks[4]).toBe('2026-06-29');
  });

  it('keeps every Monday across the March 2026 daylight-saving switch', () => {
    expect(monthWeekStarts(new Date('2026-03-20T10:00:00Z'))).toEqual([
      '2026-02-23',
      '2026-03-02',
      '2026-03-09',
      '2026-03-16',
      '2026-03-23',
      '2026-03-30',
    ]);
  });
});

describe('buildWeeklyBars', () => {
  it('fills missing and future weeks with 0 and marks the current week', () => {
    const now = new Date('2026-11-12T10:00:00Z');
    const bars = buildWeeklyBars(
      monthWeekStarts(now),
      [{ week_start: '2026-11-09', completed_orders: 3 }],
      '2026-11-09',
    );
    expect(weeksToRequest(now)).toBe(3);
    expect(bars.map((b) => b.value)).toEqual([0, 0, 3, 0, 0, 0]);
    expect(bars[0]!.label).toBe('26 Oct');
    expect(bars.filter((b) => b.isCurrent).map((b) => b.weekStart)).toEqual(['2026-11-09']);
  });
});
