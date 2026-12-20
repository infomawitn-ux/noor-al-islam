import { describe, it, expect, beforeEach, vi } from 'vitest';
import { formatDistance } from '../src/lib/geo.js';
import { getLocation, saveLocation } from '../src/lib/location.js';
import { setSetting } from '../src/lib/settings.js';
import { renderHome } from '../src/ui/home.js';

describe('settings effects', () => {
  beforeEach(() => { localStorage.clear(); vi.unstubAllGlobals(); });

  it('shows distance in miles when chosen', () => {
    setSetting('distUnit', 'mi');
    expect(formatDistance(1609.344)).toBe('1.0 ميل');
    expect(formatDistance(100)).toBe('328 قدم');
  });
  it('manual mode returns the chosen city without asking GPS', async () => {
    const gps = vi.fn();
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: gps } });
    saveLocation({ lat: 35, lon: 139, label: 'طوكيو' });
    setSetting('locationMode', 'manual');
    expect((await getLocation()).label).toBe('طوكيو');
    expect(gps).not.toHaveBeenCalled();
  });
  it('strict gps throws instead of falling back to the saved city', async () => {
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (ok, fail) => fail(new Error('denied')) } });
    saveLocation({ lat: 35, lon: 139, label: 'طوكيو' });
    await expect(getLocation(true)).rejects.toThrow();
  });
  it('home honours 12h time and Fahrenheit', () => {
    setSetting('timeFormat', '12'); setSetting('tempUnit', 'F');
    const times = { Fajr:'05:30', Sunrise:'07:00', Dhuhr:'12:30', Asr:'15:30', Maghrib:'18:00', Isha:'19:30' };
    const root = document.createElement('div');
    renderHome(root, { now: new Date(2026, 11, 20, 8, 0), location: { label: 'x' }, today: { times, hijri: { day: 9, monthAr: 'رجب', year: 1448 } }, tomorrow: { times }, weather: { tempC: 0, textAr: 'صافٍ' } });
    expect(root.textContent).toContain('3:30 م');
    expect(root.textContent).toContain('32°ف');
  });
});
