import { describe, expect, it } from 'vitest';

import { greetingFor } from './dashboard-logic';

// 2026-11-10 is CET (UTC+1), so Ljubljana HH:MM is UTC (HH-1):MM.
const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(Date.UTC(2026, 10, 10, h! - 1, m));
};

describe('greetingFor (Ljubljana)', () => {
  it('switches at 05:00, 12:00 and 18:00', () => {
    expect(greetingFor(at('04:59'))).toBe('Good evening');
    expect(greetingFor(at('05:00'))).toBe('Good morning');
    expect(greetingFor(at('11:59'))).toBe('Good morning');
    expect(greetingFor(at('12:00'))).toBe('Good afternoon');
    expect(greetingFor(at('17:59'))).toBe('Good afternoon');
    expect(greetingFor(at('18:00'))).toBe('Good evening');
  });
});
