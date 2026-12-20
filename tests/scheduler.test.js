import { describe, it, expect } from 'vitest';
import { buildSchedule } from '../src/lib/scheduler.js';

const times = { Fajr:'05:30', Sunrise:'07:00', Dhuhr:'12:30', Asr:'15:30', Maghrib:'18:00', Isha:'19:30' };
const d1 = new Date(2026, 11, 20), d2 = new Date(2026, 11, 21);

describe('buildSchedule', () => {
  it('two days -> 10 entries, no sunrise', () => {
    const s = buildSchedule([{ date: d1, times }, { date: d2, times }], new Date(2026, 11, 20, 0, 0));
    expect(s).toHaveLength(10);
    expect(s.some((x) => x.name === 'Sunrise')).toBe(false);
  });
  it('drops past times', () => {
    const s = buildSchedule([{ date: d1, times }], new Date(2026, 11, 20, 13, 0));
    expect(s.map((x) => x.name)).toEqual(['Asr', 'Maghrib', 'Isha']);
  });
  it('ids unique and stable', () => {
    const s = buildSchedule([{ date: d1, times }, { date: d2, times }], new Date(2026, 11, 20, 0, 0));
    expect(new Set(s.map((x) => x.id)).size).toBe(10);
    expect(s[0].id).toBe(20261220 * 10 + 0);
  });
  it('skips invalid time', () => {
    const s = buildSchedule([{ date: d1, times: { ...times, Dhuhr: '--:--' } }], new Date(2026, 11, 20, 0, 0));
    expect(s.map((x) => x.name)).not.toContain('Dhuhr');
  });
});
