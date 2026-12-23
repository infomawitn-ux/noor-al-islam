import { describe, it, expect } from 'vitest';
import { openState, alwaysOpen, dutySearch } from '../src/lib/hours.js';

// 2026-12-21 is a Monday
const at = (day, h, m = 0) => new Date(2026, 11, day, h, m);

describe('opening hours', () => {
  it('reads the usual pharmacy format', () => {
    const s = 'Mo-Fr 08:30-12:30,15:00-19:00; Sa 09:00-12:00; Su,PH off';
    expect(openState(s, at(21, 9))).toBe('open');
    expect(openState(s, at(21, 13))).toBe('closed');
    expect(openState(s, at(21, 18, 59))).toBe('open');
    expect(openState(s, at(21, 19))).toBe('closed');
    expect(openState(s, at(26, 10))).toBe('open');
    expect(openState(s, at(27, 10))).toBe('closed');
  });
  it('handles 24/7, overnight, every-day and later rules', () => {
    expect(openState('24/7', at(27, 3))).toBe('open');
    expect(alwaysOpen('24/7')).toBe(true);
    expect(alwaysOpen('Mo-Su 00:00-24:00')).toBe(true);
    expect(alwaysOpen('Mo-Fr 08:00-20:00')).toBe(false);
    expect(openState('Mo 20:00-08:00', at(22, 7))).toBe('open');
    expect(openState('Mo 20:00-08:00', at(22, 9))).toBe('closed');
    expect(openState('08:00-20:00', at(27, 10))).toBe('open');
    expect(openState('Mo-Su 08:00-20:00; We off', at(23, 10))).toBe('closed');
    expect(openState('Mo-Fr 09:00-13:00, Sa 09:00-12:00', at(26, 10))).toBe('open');
    expect(openState('Mo, We 10:00-12:00', at(23, 11))).toBe('open');
  });
  it('says unknown rather than guessing', () => {
    for (const s of [null, '', 'sunrise-sunset', 'Jun-Aug 09:00-18:00', 'Mo-Fr 09:00+', 'Mo-Fr 09:00-18:00 "on call"', 'week 1-53/2 Mo 09:00-12:00']) {
      expect(openState(s, at(21, 10))).toBe('unknown');
    }
  });
});

describe('duty pharmacy search', () => {
  it('uses the words of the country', () => {
    expect(dutySearch('it', 'Lavis').query).toBe('farmacia di turno Lavis');
    expect(dutySearch('FR', 'Lyon').query).toBe('pharmacie de garde Lyon');
    expect(dutySearch('TN', 'تونس').lang).toBe('fr');
    expect(dutySearch(undefined, 'Oslo').query).toBe('duty pharmacy Oslo');
    expect(dutySearch('it', 'Lavis').url).toBe('https://www.google.com/search?q=farmacia%20di%20turno%20Lavis');
  });
});
