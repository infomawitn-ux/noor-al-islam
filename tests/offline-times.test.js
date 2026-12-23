import { describe, it, expect, beforeEach, vi } from 'vitest';
import { computeDay, autoMethod, hijriLocal } from '../src/lib/offline-times.js';
import { fetchDay } from '../src/lib/prayer.js';

const mins = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const day = new Date(2026, 11, 22, 12);
const rabat = [34.02, -6.84];
// the test machine's time zone does not matter: compare differences between prayers and between methods
const at = (opts) => computeDay(...rabat, day, opts).times;

describe('prayer times computed on the phone', () => {
  beforeEach(() => { localStorage.clear(); });
  it('follows the chosen method, school and custom angles', () => {
    const mwl = at({ method: 3 }); const uoif = at({ method: 12 });
    expect(mins(uoif.Fajr) - mins(mwl.Fajr)).toBeGreaterThan(20);
    expect(mins(at({ method: 3, school: 1 }).Asr)).toBeGreaterThan(mins(mwl.Asr));
    expect(at({ customAngles: true, fajrAngle: 12, ishaAngle: 12 }).Fajr).toBe(uoif.Fajr);
    expect(mins(at({ method: 4 }).Isha) - mins(at({ method: 4 }).Maghrib)).toBe(90);
    expect(mins(at({ method: 21 }).Dhuhr) - mins(mwl.Dhuhr)).toBe(5);
  });
  it('auto uses what the internet used near here, else the time zone', () => {
    expect(autoMethod(34, -6.8, 'Africa/Casablanca')).toBe(21);
    expect(autoMethod(46, 11, 'Europe/Rome')).toBe(3);
    expect(autoMethod(40, -74, 'America/New_York')).toBe(2);
    localStorage.setItem('rf:autoMethod', JSON.stringify({ v: { id: 5, lat: 46.1, lon: 11.1 }, exp: 1 }));
    expect(autoMethod(46.14, 11.11, 'Europe/Rome')).toBe(5);
    expect(autoMethod(21, 39, 'Europe/Rome')).toBe(3);
  });
  it('gives the Hijri date with its correction', () => {
    expect(hijriLocal(day).year).toBe(1448);
    expect(hijriLocal(day, 1).day).toBe(hijriLocal(day).day + 1);
  });
  it('an online answer is remembered, so going offline keeps the same method', async () => {
    const body = { data: { timings: { Fajr: '06:06', Sunrise: '07:55', Dhuhr: '12:14', Asr: '14:20', Maghrib: '16:33', Isha: '18:16' }, date: { hijri: { day: '1', month: { ar: 'رجب', en: 'Rajab' }, year: '1448' } }, meta: { method: { id: 5 }, timezone: 'Europe/Rome' } } };
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => body })));
    await fetchDay(46.14, 11.11, day, { method: 'auto' });
    expect(autoMethod(46.14, 11.11, 'Europe/Rome')).toBe(5);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));
    const r = await fetchDay(46.14, 11.11, new Date(2027, 0, 5), { method: 'auto' });
    expect(r.offline).toBe(true);
    vi.unstubAllGlobals();
  });
});
