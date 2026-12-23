import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountDashboard, TILES } from '../src/ui/dashboard.js';
import { setSetting } from '../src/lib/settings.js';

const times = { Fajr: '05:30', Sunrise: '07:00', Dhuhr: '12:30', Asr: '15:30', Maghrib: '18:00', Isha: '19:30' };
const data = { today: { times, hijri: { day: 9, monthAr: 'رجب', year: 1448 } }, tomorrow: { times }, location: { label: 'الرباط, المغرب' } };

describe('dashboard', () => {
  beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 21, 10, 5, 7)); });
  const mk = (over = {}) => {
    const root = document.createElement('div');
    const open = vi.fn();
    const d = mountDashboard(root, { open, getData: () => data, ...over });
    return { root, open, d };
  };

  it('shows the current time first, then the seven features each with an icon', () => {
    const { root, d } = mk();
    expect(root.querySelector('#d-time').textContent).toBe('10:05');
    expect(root.querySelector('#d-sec').textContent).toBe(':07');
    expect(root.firstElementChild.classList.contains('hero')).toBe(true);
    const tiles = [...root.querySelectorAll('.tile')];
    expect(tiles.map((t) => t.dataset.open)).toEqual(TILES.map(([id]) => id));
    expect(tiles).toHaveLength(7);
    tiles.forEach((t) => expect(t.querySelector('svg')).not.toBeNull());
    expect(new Set(tiles.map((t) => t.querySelector('svg').innerHTML)).size).toBe(7);
    d.stop();
  });
  it('clock keeps ticking', () => {
    const { root, d } = mk();
    vi.advanceTimersByTime(3000);
    expect(root.querySelector('#d-sec').textContent).toBe(':10');
    d.stop();
  });
  it('shows dates, place and the next prayer', () => {
    const { root, d } = mk();
    expect(root.querySelector('#d-date').textContent).toContain('1448');
    expect(root.querySelector('#d-loc').textContent).toBe('📍 الرباط');
    expect(root.querySelector('#d-next').textContent).toMatch(/\d\d:\d\d/);
    d.stop();
  });
  it('works before prayer data has loaded', () => {
    const { root, d } = mk({ getData: () => null });
    expect(root.querySelector('#d-time').textContent).toBe('10:05');
    expect(root.querySelector('#d-next').textContent).toBe('');
    d.stop();
  });
  it('tapping a tile opens that feature', () => {
    const { root, open, d } = mk();
    root.querySelector('[data-open=quran]').click();
    expect(open).toHaveBeenCalledWith('quran');
    d.stop();
  });
  it('live stream is click-to-play, at the bottom, and can be turned off', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    let { root, d } = mk();
    expect(root.querySelector('iframe')).toBeNull();
    expect(root.lastElementChild.classList.contains('live')).toBe(true);
    root.querySelector('[data-act=live]').click();
    await vi.advanceTimersByTimeAsync(50);
    expect(root.querySelector('iframe')).not.toBeNull();
    d.stop();
    setSetting('showLive', false);
    ({ root, d } = mk());
    expect(root.querySelector('.live')).toBeNull();
    d.stop();
    vi.unstubAllGlobals();
  });
  it('12-hour clock follows the setting', () => {
    setSetting('timeFormat', '12');
    const { root, d } = mk();
    expect(root.querySelector('#d-time').textContent).toContain('10:05');
    expect(root.querySelector('#d-time').textContent).not.toBe('10:05');
    d.stop();
  });
});
