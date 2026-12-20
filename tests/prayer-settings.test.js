import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fetchDay, nextPrayer, zonedDate } from '../src/lib/prayer.js';
import { buildSchedule } from '../src/lib/scheduler.js';

const body = (day = '9') => ({
  data: {
    timings: { Fajr: '05:30', Sunrise: '07:00', Dhuhr: '12:30', Asr: '15:30', Maghrib: '18:00', Isha: '19:30' },
    date: { hijri: { day, month: { ar: 'رَجَب' }, year: '1448' } },
    meta: { timezone: 'Asia/Tokyo' },
  },
});
const times = { Fajr: '05:30', Sunrise: '07:00', Dhuhr: '12:30', Asr: '15:30', Maghrib: '18:00', Isha: '19:30' };

describe('fetchDay with settings', () => {
  beforeEach(() => localStorage.clear());

  it('auto method sends no method param but sends school', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body() }));
    await fetchDay(30, 31, new Date(2026, 11, 20), { method: 'auto', school: 1, hijriAdjust: 0 });
    const url = fetch.mock.calls[0][0];
    expect(url).toContain('school=1');
    expect(url).not.toContain('method=');
  });
  it('explicit method is sent', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body() }));
    await fetchDay(30, 31, new Date(2026, 11, 20), { method: 21, school: 0, hijriAdjust: 0 });
    expect(fetch.mock.calls[0][0]).toContain('method=21');
  });
  it('different settings do not share a cache entry', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body() }));
    await fetchDay(30, 31, new Date(2026, 11, 20), { method: 3, school: 0, hijriAdjust: 0 });
    await fetchDay(30, 31, new Date(2026, 11, 20), { method: 5, school: 0, hijriAdjust: 0 });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('hijri adjustment uses the shifted gregorian date', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => body('9') })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { hijri: { day: '11', month: { ar: 'رَجَب' }, year: '1448' } } }) });
    vi.stubGlobal('fetch', f);
    const r = await fetchDay(30, 31, new Date(2026, 11, 20), { method: 'auto', school: 0, hijriAdjust: 2 });
    expect(f.mock.calls[1][0]).toContain('/gToH/22-12-2026');
    expect(r.hijri.day).toBe(11);
  });
  it('keeps unadjusted hijri if the shifted lookup fails', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => body('9') })
      .mockRejectedValueOnce(new Error('net'));
    vi.stubGlobal('fetch', f);
    const r = await fetchDay(30, 31, new Date(2026, 11, 20), { method: 'auto', school: 0, hijriAdjust: -1 });
    expect(r.hijri.day).toBe(9);
  });
  it('returns the location time zone', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body() }));
    expect((await fetchDay(35, 139, new Date(2026, 11, 20), { method: 'auto', school: 0, hijriAdjust: 0 })).tz).toBe('Asia/Tokyo');
  });
});

describe('time zones', () => {
  it('zonedDate converts Tokyo wall time to the right instant', () => {
    expect(zonedDate(2026, 12, 20, 0, 5, 30, 'Asia/Tokyo').toISOString()).toBe('2026-12-19T20:30:00.000Z');
  });
  it('nextPrayer uses the location zone, not the device zone', () => {
    // 2026-12-20 10:00 in Tokyo = 01:00 UTC; next is Dhuhr 12:30 Tokyo
    const now = new Date('2026-12-20T01:00:00Z');
    const r = nextPrayer(times, times, now, 'Asia/Tokyo');
    expect(r.name).toBe('Dhuhr');
    expect(r.at.toISOString()).toBe('2026-12-20T03:30:00.000Z');
  });
  it('after isha in the location zone rolls to tomorrow fajr', () => {
    const now = new Date('2026-12-20T12:00:00Z'); // 21:00 Tokyo
    const r = nextPrayer(times, times, now, 'Asia/Tokyo');
    expect(r.name).toBe('Fajr');
    expect(r.at.toISOString()).toBe('2026-12-20T20:30:00.000Z');
  });
});

describe('buildSchedule with settings', () => {
  const day = new Date(2026, 11, 20);
  it('skips prayers whose adhan is off', () => {
    const s = buildSchedule([{ date: day, times }], new Date(2026, 11, 20, 0, 0), { Fajr: false, Dhuhr: true, Asr: true, Maghrib: false, Isha: true });
    expect(s.map((x) => x.name)).toEqual(['Dhuhr', 'Asr', 'Isha']);
  });
  it('schedules by the location zone when given', () => {
    const s = buildSchedule([{ date: day, times, tz: 'Asia/Tokyo' }], new Date('2026-12-19T00:00:00Z'));
    expect(s[0].at.toISOString()).toBe('2026-12-19T20:30:00.000Z');
  });
});
