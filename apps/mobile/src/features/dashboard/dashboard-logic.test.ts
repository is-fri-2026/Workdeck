import { describe, expect, it } from 'vitest';

import { clientInitials, greetingFor, sortHomeOrders } from './dashboard-logic';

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

describe('sortHomeOrders', () => {
  it('puts open before completed, then sorts by priority and appointment start', () => {
    const order = (
      id: string,
      status: 'scheduled' | 'completed',
      priority: 'urgent' | 'high' | 'normal' | 'low',
      hour: string,
    ) => ({ id, status, priority, scheduled_start: `2026-11-10T${hour}:00:00+00:00` });
    const input = [
      order('done-urgent', 'completed', 'urgent', '07'),
      order('low', 'scheduled', 'low', '08'),
      order('normal-late', 'scheduled', 'normal', '12'),
      order('urgent', 'scheduled', 'urgent', '15'),
      order('normal-early', 'scheduled', 'normal', '09'),
      order('done-low', 'completed', 'low', '06'),
      order('high', 'scheduled', 'high', '16'),
    ];

    expect(sortHomeOrders(input).map((o) => o.id)).toEqual([
      'urgent',
      'high',
      'normal-early',
      'normal-late',
      'low',
      'done-urgent',
      'done-low',
    ]);
    expect(input[0]!.id).toBe('done-urgent'); // the query result is not mutated
  });
});

describe('clientInitials', () => {
  it('drops legal forms, keeps diacritics and uses 2 letters of a single word', () => {
    expect(clientInitials('Hotel Central d.o.o.')).toBe('HC');
    expect(clientInitials('Čermelj Đuro d.o.o.')).toBe('ČĐ');
    expect(clientInitials('FRI')).toBe('FR');
    expect(clientInitials('Petra Kos')).toBe('PK');
  });

  it('handles spaced legal forms, quotes, emoji, lowercase and names without letters', () => {
    expect(clientInitials('Petrol d. o. o.')).toBe('PE');
    expect(clientInitials('Elektro D.O.O')).toBe('EL');
    expect(clientInitials('„Kmetija“ Novak, s.p.')).toBe('KN');
    expect(clientInitials('🔧 Servis Kos')).toBe('SK');
    expect(clientInitials('  hotel   central ')).toBe('HC');
    expect(clientInitials('123 Servis')).toBe('1S');
    expect(clientInitials('X')).toBe('X');
    expect(clientInitials('d.o.o.')).toBe('');
    expect(clientInitials('— & —')).toBe('');
  });
});
