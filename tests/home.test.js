import { describe, it, expect } from 'vitest';
import { renderHome } from '../src/ui/home.js';

const times = { Fajr:'05:30', Sunrise:'07:00', Dhuhr:'12:30', Asr:'15:30', Maghrib:'18:00', Isha:'19:30' };
const ready = {
  now: new Date(2026, 11, 20, 8, 0),
  location: { label: 'القاهرة' },
  today: { times, hijri: { day: 9, monthAr: 'رجب', year: 1448 } },
  tomorrow: { times },
  weather: { tempC: 21, textAr: 'صافٍ' },
};

describe('renderHome', () => {
  it('shows next prayer, dates, weather', () => {
    const root = document.createElement('div');
    renderHome(root, ready);
    expect(root.textContent).toContain('الظهر');
    expect(root.textContent).toContain('9 رجب 1448 هـ');
    expect(root.textContent).toContain('21°');
    expect(root.textContent).toContain('04:30:00');
  });
  it('shows clear message with no data', () => {
    const root = document.createElement('div');
    renderHome(root, { now: new Date(), error: 'no-data' });
    expect(root.textContent).toContain('لا اتصال ولا بيانات محفوظة');
  });
  it('offers manual city when location denied', () => {
    const root = document.createElement('div');
    renderHome(root, { now: new Date(), error: 'no-location' });
    expect(root.querySelector('input[name="city"]')).not.toBeNull();
  });
  it('lists all six prayers', () => {
    const root = document.createElement('div');
    renderHome(root, ready);
    expect(root.querySelectorAll('.prayer-row')).toHaveLength(6);
  });
});
