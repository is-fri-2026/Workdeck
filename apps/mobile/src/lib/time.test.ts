import { describe, expect, it } from 'vitest';

import {
  dayRange,
  formatClock,
  formatDuration,
  formatDurationExact,
  formatRelativeTime,
  weekRange,
} from './time';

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

describe('formatRelativeTime (Europe/Ljubljana)', () => {
  const now = '2026-11-12T12:00:00Z'; // 13:00 in Ljubljana

  it('counts minutes, and treats under a minute or the future as "Just now"', () => {
    expect(formatRelativeTime('2026-11-12T11:59:30Z', now)).toBe('Just now');
    expect(formatRelativeTime('2026-11-12T12:05:00Z', now)).toBe('Just now');
    expect(formatRelativeTime('2026-11-12T11:59:00Z', now)).toBe('1 min ago');
    expect(formatRelativeTime('2026-11-12T11:00:01Z', now)).toBe('59 min ago');
  });

  it('counts whole hours on the same day', () => {
    expect(formatRelativeTime('2026-11-12T11:00:00Z', now)).toBe('1 h ago');
    expect(formatRelativeTime('2026-11-12T08:30:00Z', now)).toBe('3 h ago');
  });

  it('says "Yesterday" across Ljubljana midnight, even within one UTC day', () => {
    // 23:00 on 10 Nov, seen at 00:30 on 11 Nov.
    expect(formatRelativeTime('2026-11-10T22:00:00Z', '2026-11-10T23:30:00Z')).toBe(
      'Yesterday, 23:00',
    );
  });

  it('shows the date when older, and the year when it differs', () => {
    expect(formatRelativeTime('2026-11-10T08:30:00Z', now)).toBe('10 Nov, 09:30');
    expect(formatRelativeTime('2025-11-10T08:30:00Z', now)).toBe('10 Nov 2025, 09:30');
  });
});

describe('formatDurationExact', () => {
  it('keeps seconds, pads after a larger unit, floors and never goes negative', () => {
    expect(formatDurationExact(3932)).toBe('1 h 05 min 32 s');
    expect(formatDurationExact(3600)).toBe('1 h 00 min 00 s');
    expect(formatDurationExact(2710)).toBe('45 min 10 s');
    expect(formatDurationExact(65)).toBe('1 min 05 s');
    expect(formatDurationExact(32.9)).toBe('32 s');
    expect(formatDurationExact(-5)).toBe('0 s');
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
