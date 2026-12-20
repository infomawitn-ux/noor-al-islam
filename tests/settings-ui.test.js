import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountSettings } from '../src/ui/settings.js';
import { getSettings, setSetting, setAdhan } from '../src/lib/settings.js';

function setup(extra = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const onChange = vi.fn();
  const deps = {
    getSettings, setSetting, setAdhan, onChange,
    notif: null,
    searchCity: vi.fn().mockResolvedValue([{ lat: 35, lon: 139, label: 'طوكيو, اليابان' }]),
    saveLocation: vi.fn(),
    useGps: vi.fn().mockResolvedValue({ lat: 1, lon: 2 }),
    getLabel: () => 'الرباط',
    version: '1.0.2',
    ...extra,
  };
  mountSettings(root, deps);
  return { root, onChange, deps };
}
const change = (el, value) => { if (value !== undefined) el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); };

describe('settings screen', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; });

  it('renders every section and the version', () => {
    const { root } = setup();
    for (const t of ['الصلاة', 'الأذان', 'الموقع', 'القرآن', 'العرض والوحدات', 'حول التطبيق', 'الإصدار 1.0.2']) expect(root.textContent).toContain(t);
  });
  it('changing the method saves a number and notifies', () => {
    const { root, onChange } = setup();
    change(root.querySelector('[data-set=method]'), '21');
    expect(getSettings().method).toBe(21);
    expect(onChange).toHaveBeenCalledWith('method');
  });
  it('keeps method auto as a string', () => {
    const { root } = setup();
    change(root.querySelector('[data-set=method]'), '3');
    change(root.querySelector('[data-set=method]'), 'auto');
    expect(getSettings().method).toBe('auto');
  });
  it('school and hijri adjust are numeric', () => {
    const { root } = setup();
    change(root.querySelector('[data-set=school]'), '1');
    change(root.querySelector('[data-set=hijriAdjust]'), '-1');
    expect(getSettings().school).toBe(1);
    expect(getSettings().hijriAdjust).toBe(-1);
  });
  it('unchecking one adhan only disables that prayer', () => {
    const { root, onChange } = setup();
    const box = root.querySelector('[data-adhan=Maghrib]');
    box.checked = false; change(box);
    expect(getSettings().adhan.Maghrib).toBe(false);
    expect(getSettings().adhan.Fajr).toBe(true);
    expect(onChange).toHaveBeenCalledWith('adhan');
  });
  it('web build explains adhan is app-only and has no test button', () => {
    const { root } = setup();
    expect(root.textContent).toContain('تطبيق أندرويد فقط');
    expect(root.querySelector('[data-act=test]')).toBeNull();
  });
  it('native build shows permission and test buttons and reports the result', async () => {
    const notif = { check: vi.fn().mockResolvedValue('ok'), request: vi.fn().mockResolvedValue(false), test: vi.fn().mockResolvedValue(true) };
    const { root } = setup({ notif });
    root.querySelector('[data-act=perm]').click();
    await vi.waitFor(() => expect(root.querySelector('#adhan-status').textContent).toContain('ناقصة'));
    root.querySelector('[data-act=test]').click();
    await vi.waitFor(() => expect(root.querySelector('#adhan-status').textContent).toContain('5 ثوانٍ'));
  });
  it('quran prefs go to the same key the quran screen reads', () => {
    const { root, onChange } = setup();
    change(root.querySelector('[data-pref=reciter]'), 'ar.husary');
    expect(JSON.parse(localStorage.getItem('rf:prefs')).reciter).toBe('ar.husary');
    expect(onChange).toHaveBeenCalledWith('quran');
  });
  it('picking a city switches to manual mode', async () => {
    const { root, deps, onChange } = setup();
    root.querySelector('input[name=city]').value = 'طوكيو';
    root.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await vi.waitFor(() => expect(root.querySelector('[data-act=pick]')).not.toBeNull());
    root.querySelector('[data-act=pick]').click();
    expect(deps.saveLocation).toHaveBeenCalledWith({ lat: 35, lon: 139, label: 'طوكيو, اليابان' });
    expect(getSettings().locationMode).toBe('manual');
    expect(onChange).toHaveBeenCalledWith('location');
  });
  it('gps button switches back to gps mode', async () => {
    setSetting('locationMode', 'manual');
    const { root, deps } = setup();
    root.querySelector('[data-act=gps]').click();
    await vi.waitFor(() => expect(deps.useGps).toHaveBeenCalled());
    expect(getSettings().locationMode).toBe('gps');
  });
  it('shows a clear message when gps fails', async () => {
    const { root } = setup({ useGps: vi.fn().mockRejectedValue(new Error('x')) });
    root.querySelector('[data-act=gps]').click();
    await vi.waitFor(() => expect(root.querySelector('#loc-status').textContent).toContain('تعذر تحديد موقعك'));
  });
});
