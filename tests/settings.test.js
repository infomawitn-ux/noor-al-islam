import { describe, it, expect, beforeEach } from 'vitest';
import { getSettings, setSetting, setAdhan, formatTime, formatTemp, METHODS, DEFAULTS } from '../src/lib/settings.js';

describe('settings', () => {
  beforeEach(() => localStorage.clear());

  it('returns defaults when nothing saved', () => {
    expect(getSettings()).toEqual(DEFAULTS);
  });
  it('persists a value and keeps others', () => {
    setSetting('school', 1);
    const s = getSettings();
    expect(s.school).toBe(1);
    expect(s.method).toBe('auto');
  });
  it('toggles one prayer adhan without touching the rest', () => {
    setAdhan('Asr', false);
    const a = getSettings().adhan;
    expect(a.Asr).toBe(false);
    expect(a.Fajr).toBe(true);
    expect(a.Isha).toBe(true);
  });
  it('survives corrupt storage', () => {
    localStorage.setItem('rf:settings', '{oops');
    expect(getSettings()).toEqual(DEFAULTS);
  });
  it('lists auto first and unique ids', () => {
    expect(METHODS[0].id).toBe('auto');
    expect(new Set(METHODS.map((m) => m.id)).size).toBe(METHODS.length);
  });
  it('formats time in 24h by default and 12h on request', () => {
    expect(formatTime('13:05')).toBe('13:05');
    setSetting('timeFormat', '12');
    expect(formatTime('13:05')).toBe('1:05 م');
    expect(formatTime('00:10')).toBe('12:10 ص');
    expect(formatTime('--:--')).toBe('--:--');
  });
  it('formats temperature in C or F', () => {
    expect(formatTemp(21)).toBe('21°');
    setSetting('tempUnit', 'F');
    expect(formatTemp(0)).toBe('32°ف');
    expect(formatTemp(21)).toBe('70°ف');
  });
});
