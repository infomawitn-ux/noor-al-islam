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
  it('computes on the phone when there is no internet and nothing cached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));
    const r = await fetchDay(1, 2, new Date(2026, 11, 20));
    expect(r.offline).toBe(true);
    expect(r.times.Fajr).toMatch(/^\d\d:\d\d$/);
    expect(r.hijri.year).toBe(1448);
    expect(localStorage.length).toBe(0); // computed times are never cached as if they came from the internet
  });
});

describe('automatic calculation method outside France', () => {
  const body = (id, tz, fajr) => ({ ok: true, json: async () => ({ data: { timings: { Fajr: fajr, Sunrise: '07:55', Dhuhr: '12:14', Asr: '14:20', Maghrib: '16:40', Isha: '18:16' }, date: { hijri: { day: '1', month: { ar: 'رجب', en: 'Rajab' }, year: '1448' } }, meta: { method: { id }, timezone: tz } } }) });
  beforeEach(() => { localStorage.clear(); });
  it('Italy: auto gets the UOIF 12-degree answer, so Muslim World League is asked instead', async () => {
    const f = vi.fn(async (u) => (u.includes('method=3') ? body(3, 'Europe/Rome', '06:06') : body(12, 'Europe/Rome', '06:42')));
    vi.stubGlobal('fetch', f);
    const r = await fetchDay(46.14, 11.11, new Date(2026, 11, 22), { method: 'auto' });
    expect(r.times.Fajr).toBe('06:06');
    expect(f).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });
  it('France keeps the French method, and a chosen method is never overridden', async () => {
    const f = vi.fn(async () => body(12, 'Europe/Paris', '06:42'));
    vi.stubGlobal('fetch', f);
    expect((await fetchDay(48.85, 2.35, new Date(2026, 11, 22), { method: 'auto' })).times.Fajr).toBe('06:42');
    expect(f).toHaveBeenCalledTimes(1);
    localStorage.clear();
    const g = vi.fn(async () => body(12, 'Europe/Rome', '06:42'));
    vi.stubGlobal('fetch', g);
    expect((await fetchDay(46.14, 11.11, new Date(2026, 11, 22), { method: 12 })).times.Fajr).toBe('06:42');
    expect(g).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe('fallback failure', () => {
  beforeEach(() => { localStorage.clear(); });
  it('if the Muslim World League request keeps failing, the French answer is shown but not kept for a week; the method name is reported', async () => {
    const mk = (id, tz, fajr) => ({ ok: true, json: async () => ({ data: { timings: { Fajr: fajr, Sunrise: '07:55', Dhuhr: '12:14', Asr: '14:20', Maghrib: '16:40', Isha: '18:16' }, date: { hijri: { day: '1', month: { ar: 'رجب', en: 'Rajab' }, year: '1448' } }, meta: { method: { id, name: 'M' + id }, timezone: tz } } }) });
    let fail = true;
    const f = vi.fn(async (u) => (u.includes('method=3') ? (fail ? { ok: false } : mk(3, 'Europe/Rome', '06:06')) : mk(12, 'Europe/Rome', '06:42')));
    vi.stubGlobal('fetch', f);
    vi.useFakeTimers();
    const p = fetchDay(46.14, 11.11, new Date(2026, 11, 22), { method: 'auto' });
    await vi.advanceTimersByTimeAsync(5000);
    expect((await p).times.Fajr).toBe('06:42');
    const entry = JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.includes('day4'))));
    expect(entry.exp - Date.now()).toBeLessThan(10 * 60 * 1000);
    fail = false;
    await vi.advanceTimersByTimeAsync(6 * 60 * 1000);
    const again = fetchDay(46.14, 11.11, new Date(2026, 11, 22), { method: 'auto' });
    await vi.advanceTimersByTimeAsync(5000);
    const r = await again;
    expect(r.times.Fajr).toBe('06:06'); expect(r.method).toBe('M3');
    vi.useRealTimers(); vi.unstubAllGlobals();
  });
});
