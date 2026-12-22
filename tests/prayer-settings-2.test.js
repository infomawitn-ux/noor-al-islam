import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountPrayerSettings } from '../src/ui/prayer-settings.js';
import { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, alertFor } from '../src/lib/settings.js';
import { applyFixed, fetchDay } from '../src/lib/prayer.js';
import { buildSchedule, inQuiet } from '../src/lib/scheduler.js';

const change = (el, value) => { if (value !== undefined) el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); };
function setup() {
  const root = document.createElement('div'); document.body.appendChild(root);
  const onChange = vi.fn();
  mountPrayerSettings(root, { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, onChange, onBack() {}, notif: null });
  return { root, onChange };
}
const times = { Fajr: '05:30', Sunrise: '07:00', Dhuhr: '12:30', Asr: '15:30', Maghrib: '18:00', Isha: '19:30' };
const d = (n) => new Date(2026, 11, 20 + n);
const days = [{ date: d(0), times }, { date: d(1), times }];
const early = new Date(2026, 11, 20, 0, 1);
const body = { data: { timings: times, date: { hijri: { day: '9', month: { ar: 'رَجَب', en: 'Rajab' }, year: '1448' } }, meta: { timezone: null } } };

describe('prayer settings: model', () => {
  beforeEach(() => localStorage.clear());
  it('map settings set, clear and survive merging', () => {
    setMapEntry('fixedTimes', 'Fajr', '05:45');
    setMapEntry('preBy', 'Isha', 10);
    expect(getSettings().fixedTimes).toEqual({ Fajr: '05:45' });
    expect(getSettings().preBy).toEqual({ Isha: 10 });
    setMapEntry('fixedTimes', 'Fajr', '');
    expect(getSettings().fixedTimes).toEqual({});
    setQuiet({ on: true });
    expect(getSettings().quiet).toEqual({ on: true, from: '23:00', to: '03:30', keepFajr: true });
  });
  it('reset brings every prayer setting back but keeps unrelated ones', () => {
    setSetting('method', 21); setSetting('fajrAngle', 15); setMapEntry('iqamaBy', 'Dhuhr', 20); setOffset('Fajr', 4); setSetting('ayahSize', 2);
    resetPrayerSettings();
    expect(getSettings()).toMatchObject({ method: 'auto', fajrAngle: 18 });
    expect(getSettings().iqamaBy).toEqual({});
    expect(getSettings().offsets.Fajr).toBe(0);
    expect(getSettings().ayahSize).toBe(2);
  });
  it('sunrise is off by default and never plays the full adhan', () => {
    expect(alertFor(getSettings(), 'Sunrise')).toBe('off');
    const s = buildSchedule(days, early, null, { alerts: { ...getSettings().alert, Sunrise: 'adhan' } });
    expect(s.filter((x) => x.name === 'Sunrise').every((x) => x.mode === 'soft')).toBe(true);
  });
});

describe('prayer times: fixed times and angles', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
  it('fixed times replace calculated ones; bad values are ignored; Jumu\'ah only on Friday', () => {
    const fri = new Date(2026, 11, 25); const mon = new Date(2026, 11, 21);
    expect(applyFixed(times, { Fajr: '5:45', Asr: 'xx' }, '', mon)).toMatchObject({ Fajr: '05:45', Asr: '15:30' });
    expect(applyFixed(times, {}, '13:15', fri).Dhuhr).toBe('13:15');
    expect(applyFixed(times, {}, '13:15', mon).Dhuhr).toBe('12:30');
    expect(applyFixed(times, {}, '25:99', fri).Dhuhr).toBe('12:30');
  });
  it('custom angles use the custom method of the service and a separate cache', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, json: async () => body });
    vi.stubGlobal('fetch', f);
    await fetchDay(33, -7, new Date(2026, 11, 21), { ...getSettings(), customAngles: true, fajrAngle: 19.5, ishaAngle: 17.5 });
    expect(f.mock.calls[0][0]).toContain('method=99&methodSettings=19.5,null,17.5');
    await fetchDay(33, -7, new Date(2026, 11, 21), { ...getSettings() });
    expect(f).toHaveBeenCalledTimes(2);
    expect(f.mock.calls[1][0]).not.toContain('methodSettings');
    vi.unstubAllGlobals();
  });
  it('fixed times flow through fetchDay', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body }));
    const r = await fetchDay(33, -7, new Date(2026, 11, 21), { ...getSettings(), fixedTimes: { Isha: '21:00' }, offsets: { Isha: 5 } });
    expect(r.times.Isha).toBe('21:00');
    vi.unstubAllGlobals();
  });
});

describe('scheduling options', () => {
  it('per-prayer reminder overrides the default; "" falls back to it', () => {
    const s = buildSchedule(days, early, null, { pre: 10, preBy: { Fajr: 20, Dhuhr: 0, Asr: '' } });
    const pre = (n) => s.find((x) => x.pre && x.name === n && x.at.getDate() === 20);
    expect(pre('Fajr').minutes).toBe(20);
    expect(pre('Dhuhr')).toBeUndefined();
    expect(pre('Asr').minutes).toBe(10);
    expect(pre('Isha').minutes).toBe(10);
  });
  it('iqama reminders come after the adhan, soft, with their own ids', () => {
    const s = buildSchedule(days, early, null, { iqamaBy: { Maghrib: 15 } });
    const iq = s.filter((x) => x.iqama);
    expect(iq).toHaveLength(2);
    expect(iq[0].at).toEqual(new Date(2026, 11, 20, 18, 15));
    expect(iq[0].mode).toBe('soft');
    expect(new Set(s.map((x) => x.id)).size).toBe(s.length);
  });
  it('quiet hours turn alerts into vibration (wrapping midnight) but can spare Fajr', () => {
    const quiet = { on: true, from: '22:00', to: '06:00', keepFajr: true };
    expect(inQuiet(new Date(2026, 11, 20, 23, 0), quiet)).toBe(true);
    expect(inQuiet(new Date(2026, 11, 20, 5, 59), quiet)).toBe(true);
    expect(inQuiet(new Date(2026, 11, 20, 6, 0), quiet)).toBe(false);
    expect(inQuiet(new Date(2026, 11, 20, 23, 0), { ...quiet, on: false })).toBe(false);
    const s = buildSchedule(days, early, null, { quiet });
    const m = (n) => s.find((x) => x.name === n && x.at.getDate() === 20).mode;
    expect(m('Fajr')).toBe('adhan');
    expect(m('Isha')).toBe('adhan'); // 19:30 is outside the window
    const s2 = buildSchedule(days, early, null, { quiet: { ...quiet, from: '19:00', to: '20:00' } });
    expect(s2.find((x) => x.name === 'Isha').mode).toBe('vibrate');
  });
  it('suhoor and last-third-of-the-night alerts', () => {
    const s = buildSchedule(days, early, null, { suhoor: true, qiyam: true, imsak: 10 });
    const imsak = s.find((x) => x.name === 'Imsak');
    expect(imsak.at).toEqual(new Date(2026, 11, 20, 5, 20));
    const q = s.find((x) => x.name === 'Qiyam');
    // night = 18:00 -> 05:30 (11.5 h); two thirds = 7h40 -> 01:40
    expect(q.at).toEqual(new Date(2026, 11, 21, 1, 40));
    expect(s.filter((x) => x.name === 'Qiyam')).toHaveLength(1); // last day has no "next Fajr"
    expect(buildSchedule(days, early, null, {}).some((x) => x.night)).toBe(false);
  });
});

describe('prayer settings screen: new sections', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; });
  it('has the new sections', () => {
    const { root } = setup();
    for (const t of ['زوايا مخصصة للفجر والعشاء', 'أوقات ثابتة من مسجدك', 'ساعات الهدوء', 'الجدولة']) expect(root.textContent).toContain(t);
  });
  it('angles, fixed times, jumuah, per-prayer pre/iqama, quiet hours, night alerts and days are saved', () => {
    const { root, onChange } = setup();
    root.querySelector('[data-bool=customAngles]').checked = true; change(root.querySelector('[data-bool=customAngles]'));
    change(root.querySelector('[data-set=fajrAngle]'), '19.5');
    change(root.querySelector('[data-set=ishaAngle]'), '99');
    change(root.querySelector('[data-fixed=Fajr]'), '05:41');
    change(root.querySelector('[data-set=jumuahTime]'), '13:30');
    change(root.querySelector('[data-preby=Isha]'), '15');
    change(root.querySelector('[data-iqama=Dhuhr]'), '20');
    change(root.querySelector('[data-quiet=from]'), '21:30');
    root.querySelector('[data-quiet-bool=on]').checked = true; change(root.querySelector('[data-quiet-bool=on]'));
    root.querySelector('[data-bool=qiyamAlert]').checked = true; change(root.querySelector('[data-bool=qiyamAlert]'));
    change(root.querySelector('[data-set=scheduleDays]'), '21');
    expect(getSettings()).toMatchObject({ customAngles: true, fajrAngle: 19.5, ishaAngle: 25, jumuahTime: '13:30', qiyamAlert: true, scheduleDays: 21 });
    expect(getSettings().fixedTimes).toEqual({ Fajr: '05:41' });
    expect(getSettings().preBy).toEqual({ Isha: 15 });
    expect(getSettings().iqamaBy).toEqual({ Dhuhr: 20 });
    expect(getSettings().quiet).toMatchObject({ on: true, from: '21:30' });
    for (const k of ['fixedTimes', 'preBy', 'iqamaBy', 'quiet', 'qiyamAlert', 'scheduleDays']) expect(onChange).toHaveBeenCalledWith(k);
  });
  it('sunrise alert and reset buttons work', () => {
    const { root, onChange } = setup();
    change(root.querySelector('[data-alert=Sunrise]'), 'vibrate');
    expect(getSettings().alert.Sunrise).toBe('vibrate');
    setMapEntry('fixedTimes', 'Asr', '15:00');
    root.querySelector('[data-act=reset-fixed]').click();
    expect(getSettings().fixedTimes).toEqual({});
    root.querySelector('[data-act=reset-prayer]').click();
    expect(getSettings().alert.Sunrise).toBe('off');
    expect(onChange).toHaveBeenCalledWith('resetPrayer');
  });
});

describe('calculation check button', () => {
  it('prints what the phone computes, and reports errors instead of staying blank', async () => {
    const { mountPrayerSettings } = await import('../src/ui/prayer-settings.js');
    const { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings } = await import('../src/lib/settings.js');
    for (const [diagnose, want] of [[async () => 'app Fajr=06:06', 'Fajr=06:06'], [async () => { throw new Error('offline'); }, 'offline']]) {
      document.body.innerHTML = '';
      const root = document.createElement('div'); document.body.appendChild(root);
      mountPrayerSettings(root, { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, onChange() {}, onBack() {}, notif: null, diagnose });
      root.querySelector('[data-act=diagnose]').click();
      await vi.waitFor(() => expect(root.querySelector('#diag').textContent).toContain(want));
    }
  });
});
