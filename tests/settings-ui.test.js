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
    for (const t of ['اللغة', 'الموقع', 'العرض والوحدات', 'حول التطبيق', 'الإصدار 1.0.2']) expect(root.textContent).toContain(t);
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

describe('store build', () => {
  it('has no update controls', async () => {
    const { mountSettings } = await import('../src/ui/settings.js');
    const { getSettings, setSetting } = await import('../src/lib/settings.js');
    const root = document.createElement('div');
    mountSettings(root, { getSettings, setSetting, setAdhan: () => {}, onChange: () => {}, store: true, getLabel: () => '' });
    expect(root.querySelector('[data-act=check-update]')).toBeNull();
    expect(root.querySelector('[data-bool=updateCheck]')).toBeNull();
  });
});
