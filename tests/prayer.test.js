import { describe, it, expect, beforeEach, vi } from 'vitest';
import { nextPrayer, fetchDay } from '../src/lib/prayer.js';

const today = { Fajr:'05:30', Sunrise:'07:00', Dhuhr:'12:30', Asr:'15:30', Maghrib:'18:00', Isha:'19:30' };
const tomorrow = { ...today, Fajr:'05:31' };
const at = (h, m = 0) => new Date(2026, 11, 20, h, m);

describe('nextPrayer', () => {
  it('before fajr -> Fajr today', () => {
    const r = nextPrayer(today, tomorrow, at(5, 0));
    expect(r.name).toBe('Fajr');
    expect(r.at.getHours()).toBe(5);
  });
  it('skips sunrise and goes Dhuhr after 7', () => {
    expect(nextPrayer(today, tomorrow, at(8)).name).toBe('Dhuhr');
  });
  it('after isha -> tomorrow fajr', () => {
    const r = nextPrayer(today, tomorrow, at(22));
    expect(r.name).toBe('Fajr');
    expect(r.at.getDate()).toBe(21);
    expect(r.at.getMinutes()).toBe(31);
  });
  it('ignores missing times', () => {
    const t = { ...today, Dhuhr: '--:--' };
    expect(nextPrayer(t, tomorrow, at(8)).name).toBe('Asr');
  });
  it('all missing -> null', () => {
    const none = { Fajr:'--:--', Sunrise:'--:--', Dhuhr:'--:--', Asr:'--:--', Maghrib:'--:--', Isha:'--:--' };
    expect(nextPrayer(none, none, at(8))).toBeNull();
  });
});

const apiBody = {
  data: {
    timings: { Fajr:'05:30 (EET)', Sunrise:'07:00 (EET)', Dhuhr:'12:30 (EET)', Asr:'15:30 (EET)', Maghrib:'18:00 (EET)', Isha:'19:30 (EET)', Imsak:'05:20' },
    date: { hijri: { day:'9', month:{ number:7, ar:'رَجَب' }, year:'1448' } },
  },
};

describe('fetchDay', () => {
  beforeEach(() => localStorage.clear());
  it('maps response and strips tz suffix', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => apiBody }));
    const r = await fetchDay(30, 31, new Date(2026, 11, 20));
    expect(r.times.Fajr).toBe('05:30');
    expect(r.hijri).toEqual({ day: 9, monthAr: 'رَجَب', year: 1448 });
    expect(fetch.mock.calls[0][0]).toContain('/timings/20-12-2026');
  });
  it('falls back to stale cache offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: true, json: async () => apiBody }));
    await fetchDay(30, 31, new Date(2026, 11, 20));
    localStorage.setItem('__expire__', '1');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));
    const r = await fetchDay(30, 31, new Date(2026, 11, 20));
    expect(r.times.Isha).toBe('19:30');
  });
  it('throws clear error with no cache', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));
    await expect(fetchDay(1, 2, new Date(2026, 11, 20))).rejects.toThrow('لا اتصال ولا بيانات محفوظة');
  });
});
