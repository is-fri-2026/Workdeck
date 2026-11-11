import { describe, expect, it } from 'vitest';

import { dayRange, formatClock, formatDuration, weekRange } from './time';

const HOUR = 3_600_000;

function hoursBetween({ from, to }: { from: string; to: string }): number {
  return (new Date(to).getTime() - new Date(from).getTime()) / HOUR;
}

function lengthInHours(day: string): number {
  return hoursBetween(dayRange(day));
}

describe('dayRange (Europe/Ljubljana)', () => {
  it('spring-forward day (2026-03-29) is 23 h', () => {
    expect(lengthInHours('2026-03-29T12:00:00Z')).toBe(23);
  });

  it('fall-back day (2026-10-25) is 25 h', () => {
    expect(lengthInHours('2026-10-25T12:00:00Z')).toBe(25);
  });
});

describe('weekRange (Europe/Ljubljana, Monday weeks)', () => {
  it('maps a Sunday to the Monday before and spans the DST weeks as 167 h and 169 h', () => {
    // 2026-03-29 and 2026-10-25 are the Sundays when the clocks change.
    const spring = weekRange('2026-03-29T12:00:00Z');
    expect(spring.from).toBe('2026-03-22T23:00:00.000Z'); // Mon 23 Mar 00:00 CET
    expect(hoursBetween(spring)).toBe(167);
    const fall = weekRange('2026-10-25T12:00:00Z');
    expect(fall.from).toBe('2026-10-18T22:00:00.000Z'); // Mon 19 Oct 00:00 CEST
    expect(hoursBetween(fall)).toBe(169);
  });
});

describe('formatClock / formatDuration', () => {
  it('formats a ticking clock and stored durations', () => {
    expect(formatClock(5055)).toBe('01:24:15');
    expect(formatClock(0)).toBe('00:00:00');
    expect(formatDuration(7200)).toBe('2 h 00 min');
    expect(formatDuration(9000)).toBe('2 h 30 min');
  });
});
