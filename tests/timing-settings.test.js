import { describe, it, expect, beforeEach } from 'vitest';
import { nightTimes } from '../src/lib/prayer.js';
import { renderHome, formatCountdown } from '../src/ui/home.js';
import { mountPrayerSettings } from '../src/ui/prayer-settings.js';
import { getSettings, setSetting, setOffset, setAlert } from '../src/lib/settings.js';

const times = { Fajr: '05:30', Sunrise: '07:00', Dhuhr: '12:30', Asr: '15:30', Maghrib: '18:00', Isha: '19:30' };
const state = { now: new Date(2026, 11, 20, 8, 0), location: { label: 'x' }, today: { times, hijri: { day: 9, monthAr: 'رجب', year: 1448 } }, tomorrow: { times }, weather: null };
const render = () => { const r = document.createElement('div'); renderHome(r, state); return r; };

describe('night times', () => {
  it('imsak, midnight and last third', () => {
    const n = nightTimes(times, times, 10);
    expect(n.Imsak).toBe('05:20');
    expect(n.Midnight).toBe('23:45'); // night 18:00 -> 05:30 = 11.5h
    expect(n.LastThird).toBe('01:40');
  });
  it('imsak minutes are respected and missing data is tolerated', () => {
    expect(nightTimes(times, times, 0).Imsak).toBe('05:30');
    expect(nightTimes(times, null).Midnight).toBeNull();
    expect(nightTimes({}, {}).Imsak).toBeNull();
  });
});

describe('countdown, date and night display', () => {
  beforeEach(() => localStorage.clear());
  it('countdown seconds can be hidden', () => {
    expect(formatCountdown(3661000)).toBe('01:01:01');
    expect(formatCountdown(3661000, false)).toBe('01:01');
    setSetting('showSeconds', false);
    expect(render().querySelector('.countdown').textContent).toMatch(/^\d\d:\d\d$/);
  });
  it('date modes', () => {
    const both = render().querySelector('.dates').children.length;
    setSetting('dateMode', 'hijri'); const h = render().querySelector('.dates').children.length;
    setSetting('dateMode', 'greg'); const g = render().querySelector('.dates').children.length;
    expect([both, h, g]).toEqual([2, 1, 1]);
    setSetting('dateMode', 'hijri');
    expect(render().querySelector('.dates').textContent).toContain('1448');
  });
  it('night card appears by default and can be hidden', () => {
    expect(render().querySelector('.night').textContent).toContain('05:20');
    setSetting('showNight', false);
    expect(render().querySelector('.night')).toBeNull();
  });
});

describe('timing controls in prayer settings', () => {
  beforeEach(() => localStorage.clear());
  it('saves them', () => {
    const root = document.createElement('div');
    mountPrayerSettings(root, { getSettings, setSetting, setOffset, setAlert, onChange() {}, notif: null });
    const ch = (el) => el.dispatchEvent(new Event('change', { bubbles: true }));
    for (const k of ['showSeconds', 'showNight']) { const b = root.querySelector(`[data-bool=${k}]`); b.checked = false; ch(b); }
    const d = root.querySelector('[data-set=dateMode]'); d.value = 'greg'; ch(d);
    const i = root.querySelector('[data-set=imsakMinutes]'); i.value = '15'; ch(i);
    expect(getSettings()).toMatchObject({ showSeconds: false, showNight: false, dateMode: 'greg', imsakMinutes: 15 });
  });
});
