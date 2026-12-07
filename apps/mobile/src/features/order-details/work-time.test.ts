import { describe, expect, it } from 'vitest';

import { personalWorkSeconds } from './work-time';

describe('personalWorkSeconds', () => {
  it('subtracts a closed break and an open break that overlap the interval', () => {
    const start = '2026-11-11T08:00:00Z';
    const breaks = [
      { started_at: '2026-11-11T08:30:00Z', ended_at: '2026-11-11T08:40:00Z' }, // 10 min
      { started_at: '2026-11-11T09:50:00Z', ended_at: null }, // open, counts to the end
    ];
    // 08:00 -> 10:00 is 7200 s, minus 600 s closed, minus 600 s open = 6000 s
    expect(personalWorkSeconds(start, '2026-11-11T10:00:00Z', breaks)).toBe(6000);
    // A break that ended before I started does not count.
    expect(
      personalWorkSeconds(start, '2026-11-11T09:00:00Z', [
        { started_at: '2026-11-11T07:00:00Z', ended_at: '2026-11-11T07:30:00Z' },
      ]),
    ).toBe(3600);
  });
});
