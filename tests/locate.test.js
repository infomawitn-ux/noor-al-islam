import { describe, it, expect, beforeEach, vi } from 'vitest';
import { placeName } from '../src/lib/location.js';
import { mountDashboard } from '../src/ui/dashboard.js';

const resp = (address, ok = true) => vi.fn(async () => ({ ok, json: async () => ({ address }) }));

describe('tap your location', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; });
  it('names the place as city + country, falls back through town/village, and is empty on failure', async () => {
    expect(await placeName(34, -6, resp({ city: 'Rabat', country: 'Morocco' }))).toBe('Rabat\u060C Morocco');
    expect(await placeName(34, -6, resp({ village: 'Aït', country: 'Morocco' }))).toBe('Aït\u060C Morocco');
    expect(await placeName(34, -6, resp({}, false))).toBe('');
    expect(await placeName(34, -6, vi.fn(async () => { throw new Error('offline'); }))).toBe('');
  });
  it('the location pill is a button: tap shows progress, then the place name; a failure shows the permission hint', async () => {
    vi.useFakeTimers();
    let done; const locate = vi.fn(() => new Promise((r) => { done = r; }));
    const root = document.createElement('div'); document.body.appendChild(root);
    mountDashboard(root, { open() {}, getData: () => ({ today: { times: { Fajr: '05:00', Dhuhr: '12:00', Asr: '15:00', Maghrib: '18:00', Isha: '19:30', Sunrise: '06:30' }, hijri: { day: 1, monthAr: 'رجب', year: 1448 } }, tomorrow: null, location: { label: 'موقعي الحالي' } }), locate });
    const pill = root.querySelector('#d-loc');
    expect(pill.tagName).toBe('BUTTON');
    pill.click(); pill.click();
    expect(locate).toHaveBeenCalledTimes(1);
    expect(pill.textContent).toContain('جارٍ');
    done('Rabat\u060C Morocco'); await vi.advanceTimersByTimeAsync(10);
    expect(pill.textContent).toContain('Rabat');
    vi.useRealTimers();
  });
  it('failure message', async () => {
    const root = document.createElement('div'); document.body.appendChild(root);
    mountDashboard(root, { open() {}, getData: () => null, locate: () => Promise.reject(new Error('no')) });
    root.querySelector('#d-loc').click();
    await vi.waitFor(() => expect(root.querySelector('#d-loc').textContent).toContain('تعذر'));
  });
});
