import { describe, it, expect, vi } from 'vitest';
import { radarTileUrl, fetchRadar, fetchPointWeather } from '../src/lib/weathermap.js';

describe('weathermap', () => {
  it('radar tile url template', () => {
    expect(radarTileUrl('https://tilecache.rainviewer.com', '/v2/radar/abc')).toBe('https://tilecache.rainviewer.com/v2/radar/abc/256/{z}/{x}/{y}/2/1_1.png');
  });
  it('fetchRadar returns latest past frame', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ host: 'https://h', radar: { past: [{ path: '/a', time: 1 }, { path: '/b', time: 2 }] } }) }));
    expect(await fetchRadar()).toEqual({ host: 'https://h', path: '/b', time: 2 });
  });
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
