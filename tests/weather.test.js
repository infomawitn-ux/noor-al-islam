import { describe, it, expect, beforeEach, vi } from 'vitest';
import { weatherText, fetchWeather } from '../src/lib/weather.js';

describe('weatherText', () => {
  it('maps codes', () => {
    expect(weatherText(0)).toBe('صافٍ');
    expect(weatherText(2)).toBe('غائم جزئياً');
    expect(weatherText(63)).toBe('مطر');
    expect(weatherText(95)).toBe('عاصفة رعدية');
  });
});

describe('fetchWeather', () => {
  beforeEach(() => localStorage.clear());
  const body = { current: { temperature_2m: 21.4, weather_code: 2 } };
  it('maps response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body }));
    expect(await fetchWeather(30, 31)).toEqual({ tempC: 21, code: 2, textAr: 'غائم جزئياً' });
  });
  it('uses stale cache when offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: true, json: async () => body }));
    await fetchWeather(30, 31);
    const key = Object.keys(localStorage).find((k) => k.startsWith('rf:weather'));
    const e = JSON.parse(localStorage.getItem(key)); e.exp = 1; localStorage.setItem(key, JSON.stringify(e));
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));
    expect((await fetchWeather(30, 31)).tempC).toBe(21);
  });
});
