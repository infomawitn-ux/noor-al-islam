import { describe, it, expect, vi } from 'vitest';
import { fetchPointWeather } from '../src/lib/weathermap.js';

describe('weathermap', () => {
  it('fetchPointWeather merges forecast and marine, marine optional', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ current: { temperature_2m: 20.4, wind_speed_10m: 12, weather_code: 0 } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ current: { wave_height: 1.2 } }) });
    vi.stubGlobal('fetch', f);
    const r = await fetchPointWeather(36, 3);
    expect(r).toMatchObject({ tempC: 20, windKmh: 12, waveM: 1.2 });
    const f2 = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ current: { temperature_2m: 5, wind_speed_10m: 3, weather_code: 3 } }) }).mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({}) });
    vi.stubGlobal('fetch', f2);
    expect((await fetchPointWeather(10, 10)).waveM).toBeNull();
  });
});
