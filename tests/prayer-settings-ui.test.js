import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountPrayerSettings } from '../src/ui/prayer-settings.js';
import { getSettings, setSetting, setOffset, setAlert, setAdhan, alertFor } from '../src/lib/settings.js';
import { applyOffsets, fetchDay } from '../src/lib/prayer.js';
import { buildSchedule } from '../src/lib/scheduler.js';
import { renderHome } from '../src/ui/home.js';

function setup(extra = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const onChange = vi.fn();
  const onBack = vi.fn();
  mountPrayerSettings(root, { getSettings, setSetting, setOffset, setAlert, onChange, onBack, notif: null, ...extra });
  return { root, onChange, onBack };
}
const change = (el, value) => { if (value !== undefined) el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); };
const times = { Fajr: '05:30', Sunrise: '07:00', Dhuhr: '12:30', Asr: '15:30', Maghrib: '18:00', Isha: '19:30' };
const body = { data: { timings: times, date: { hijri: { day: '9', month: { ar: 'رَجَب', en: 'Rajab' }, year: '1448' } }, meta: { timezone: 'Asia/Tokyo' } } };

describe('prayer settings screen', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; });

  it('has the calculation, adjustment, alert and display sections', () => {
    const { root } = setup();
    for (const t of ['حساب الأوقات', 'تعديل الدقائق لكل صلاة', 'التنبيهات', 'عرض الأوقات']) expect(root.textContent).toContain(t);
  });
  it('method, school, high-latitude and hijri are saved as numbers (auto stays a string)', () => {
    const { root, onChange } = setup();
    change(root.querySelector('[data-set=method]'), '21');
    change(root.querySelector('[data-set=school]'), '1');
    change(root.querySelector('[data-set=highLat]'), '2');
    change(root.querySelector('[data-set=hijriAdjust]'), '-1');
    expect(getSettings()).toMatchObject({ method: 21, school: 1, highLat: 2, hijriAdjust: -1 });
    change(root.querySelector('[data-set=highLat]'), 'auto');
    expect(getSettings().highLat).toBe('auto');
    expect(onChange).toHaveBeenCalledWith('highLat');
  });
  it('minute offsets are saved per prayer and clamped to +-30', () => {
    const { root, onChange } = setup();
    change(root.querySelector('[data-off=Fajr]'), '2');
    change(root.querySelector('[data-off=Isha]'), '99');
    expect(getSettings().offsets.Fajr).toBe(2);
    expect(getSettings().offsets.Isha).toBe(30);
    expect(root.querySelector('[data-off=Isha]').value).toBe('30');
    expect(getSettings().offsets.Dhuhr).toBe(0);
    expect(onChange).toHaveBeenCalledWith('offsets');
  });
  it('reset puts every offset back to zero', () => {
    setOffset('Asr', 5); setOffset('Fajr', -3);
    const { root } = setup();
    root.querySelector('[data-act=reset-offsets]').click();
    expect(Object.values(getSettings().offsets).every((v) => v === 0)).toBe(true);
  });
  it('alert mode is per prayer and off also disables the adhan flag', () => {
    const { root, onChange } = setup();
    change(root.querySelector('[data-alert=Maghrib]'), 'vibrate');
    change(root.querySelector('[data-alert=Fajr]'), 'off');
    expect(alertFor(getSettings(), 'Maghrib')).toBe('vibrate');
    expect(getSettings().adhan.Fajr).toBe(false);
    expect(alertFor(getSettings(), 'Fajr')).toBe('off');
    expect(alertFor(getSettings(), 'Dhuhr')).toBe('adhan');
    expect(onChange).toHaveBeenCalledWith('alert');
  });
  it('the old per-prayer switch keeps alert mode in step', () => {
    setAdhan('Asr', false);
    expect(alertFor(getSettings(), 'Asr')).toBe('off');
    setAdhan('Asr', true);
    expect(alertFor(getSettings(), 'Asr')).toBe('adhan');
  });
  it('reminder minutes are numeric and sunrise can be hidden', () => {
    const { root } = setup();
    change(root.querySelector('[data-set=preMinutes]'), '10');
    expect(getSettings().preMinutes).toBe(10);
    const box = root.querySelector('[data-bool=showSunrise]');
    box.checked = false; change(box);
    expect(getSettings().showSunrise).toBe(false);
  });
  it('back button calls onBack', () => {
    const { root, onBack } = setup();
    root.querySelector('[data-act=back]').click();
    expect(onBack).toHaveBeenCalled();
  });
  it('web build has no test button; native shows permission result', async () => {
    expect(setup().root.querySelector('[data-act=test]')).toBeNull();
    const notif = { check: vi.fn().mockResolvedValue('ok'), request: vi.fn().mockResolvedValue(false), test: vi.fn().mockResolvedValue(true) };
    const { root } = setup({ notif });
    root.querySelector('[data-act=perm]').click();
    await vi.waitFor(() => expect(root.querySelector('#adhan-status').textContent).toContain('ناقصة'));
    root.querySelector('[data-act=test]').click();
    await vi.waitFor(() => expect(root.querySelector('#adhan-status').textContent).toContain('المهلة'));
    expect(notif.test).toHaveBeenCalledWith(5);
  });
});

describe('prayer settings effects', () => {
  beforeEach(() => localStorage.clear());

  it('applyOffsets shifts minutes, wraps midnight and ignores bad times', () => {
    expect(applyOffsets(times, { Fajr: 2, Isha: -30 })).toMatchObject({ Fajr: '05:32', Isha: '19:00', Dhuhr: '12:30' });
    expect(applyOffsets({ Isha: '23:50' }, { Isha: 20 }).Isha).toBe('00:10');
    expect(applyOffsets({ Fajr: '--:--' }, { Fajr: 5 }).Fajr).toBe('--:--');
  });
  it('fetchDay applies offsets without poisoning the cache', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body }));
    const base = { method: 'auto', school: 0, hijriAdjust: 0 };
    const a = await fetchDay(35, 139, new Date(2026, 11, 20), { ...base, offsets: { Fajr: 5 } });
    const b = await fetchDay(35, 139, new Date(2026, 11, 20), { ...base, offsets: { Fajr: 0 } });
    expect(a.times.Fajr).toBe('05:35');
    expect(b.times.Fajr).toBe('05:30');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('high-latitude rule is sent only when chosen and keeps its own cache', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body }));
    const base = { method: 'auto', school: 0, hijriAdjust: 0 };
    await fetchDay(60, 10, new Date(2026, 11, 20), { ...base, highLat: 'auto' });
    expect(fetch.mock.calls[0][0]).not.toContain('latitudeAdjustmentMethod');
    await fetchDay(60, 10, new Date(2026, 11, 20), { ...base, highLat: 3 });
    expect(fetch.mock.calls[1][0]).toContain('latitudeAdjustmentMethod=3');
  });
  it('schedule adds a reminder before each prayer and honours per-prayer modes', () => {
    const d = new Date(2026, 11, 20);
    const s = buildSchedule([{ date: d, times }], new Date(2026, 11, 20, 0, 0), null, { pre: 10, alerts: { Dhuhr: 'off', Asr: 'vibrate' } });
    expect(s.filter((x) => !x.pre).map((x) => x.name)).toEqual(['Fajr', 'Asr', 'Maghrib', 'Isha']);
    const fajrPre = s.find((x) => x.pre && x.name === 'Fajr');
    const fajr = s.find((x) => !x.pre && x.name === 'Fajr');
    expect(fajr.at - fajrPre.at).toBe(10 * 60000);
    expect(s.find((x) => x.name === 'Asr').mode).toBe('vibrate');
    expect(new Set(s.map((x) => x.id)).size).toBe(s.length);
  });
  it('a reminder already in the past is dropped but the prayer stays', () => {
    const s = buildSchedule([{ date: new Date(2026, 11, 20), times }], new Date(2026, 11, 20, 12, 25), null, { pre: 10 });
    expect(s.some((x) => x.pre && x.name === 'Dhuhr')).toBe(false);
    expect(s.some((x) => !x.pre && x.name === 'Dhuhr')).toBe(true);
  });
  it('home hides sunrise when asked and links to the prayer settings', () => {
    const root = document.createElement('div');
    const st = { now: new Date(2026, 11, 20, 8, 0), location: { label: 'x' }, today: { times, hijri: { day: 9, monthAr: 'رجب', year: 1448 } }, tomorrow: { times }, weather: null };
    renderHome(root, st);
    expect(root.textContent).toContain('الشروق');
    expect(root.querySelector('[data-act=prayer-settings]')).not.toBeNull();
    setSetting('showSunrise', false);
    renderHome(root, st);
    expect(root.textContent).not.toContain('الشروق');
  });
});
