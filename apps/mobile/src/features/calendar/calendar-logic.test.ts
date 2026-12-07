import { describe, expect, it } from 'vitest';

import { groupByDay, monthGrid, weekDayKeys } from './calendar-logic';

describe('weekDayKeys', () => {
  it('returns Monday to Sunday across a month boundary', () => {
    // 2026-11-01 is a Sunday.
    expect(weekDayKeys('2026-11-01')).toEqual([
      '2026-10-26',
      '2026-10-27',
      '2026-10-28',
      '2026-10-29',
      '2026-10-30',
      '2026-10-31',
      '2026-11-01',
    ]);
  });
});

describe('monthGrid', () => {
  it('lays out November 2026 Monday-first in 6 rows', () => {
    const rows = monthGrid(2026, 10);
    expect(rows).toHaveLength(6);
    expect(rows[0]).toEqual([null, null, null, null, null, null, '2026-11-01']);
    expect(rows[5]).toEqual(['2026-11-30', null, null, null, null, null, null]);
  });
});

describe('groupByDay (Europe/Ljubljana)', () => {
  it('puts an order just after Ljubljana midnight on the next day', () => {
    // November is CET (UTC+1): 22:59Z is 23:59 on the 10th, 23:30Z is 00:30 on the 11th.
    const late = { id: 'late', scheduled_start: '2026-11-10T22:59:00Z' };
    const early = { id: 'early', scheduled_start: '2026-11-10T23:30:00Z' };
    const byDay = groupByDay([late, early]);
    expect(byDay.get('2026-11-10')).toEqual([late]);
    expect(byDay.get('2026-11-11')).toEqual([early]);
  });
});
