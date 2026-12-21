import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountGuide } from '../src/ui/guide.js';
import { mountGuideSettings } from '../src/ui/guide-settings.js';
import { getSettings, setSetting } from '../src/lib/settings.js';

const flush = () => new Promise((r) => setTimeout(r, 0));
const change = (el, value) => { if (value !== undefined) el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); };
const places = [
  { id: 'a', name: 'ب مسجد', lat: 1, lon: 1, distanceM: 100, phone: '1', hours: '9-5' },
  { id: 'b', name: 'أ مسجد', lat: 1, lon: 1, distanceM: 500, phone: null, hours: null },
  { id: 'c', name: 'ج مسجد', lat: 1, lon: 1, distanceM: 900, phone: '3', hours: null },
];
function guide() {
  const root = document.createElement('div');
  const deps = {
    getLocation: vi.fn().mockResolvedValue({ lat: 1, lon: 1 }),
    fetchPlaces: vi.fn().mockResolvedValue(places),
    countryFromLocation: vi.fn().mockResolvedValue({ code: 'MA', name: 'المغرب' }),
    emergencyFor: vi.fn().mockReturnValue({ police: '190', ambulance: '150', fire: '150' }),
  };
  mountGuide(root, deps);
  return { root, deps };
}
const names = (root) => [...root.querySelectorAll('.place b')].map((b) => b.textContent);

describe('guide settings screen', () => {
  beforeEach(() => localStorage.clear());
  it('saves choices (numbers stay numbers)', () => {
    const root = document.createElement('div');
    const onChange = vi.fn(); const onBack = vi.fn();
    mountGuideSettings(root, { getSettings, setSetting, onChange, onBack });
    change(root.querySelector('[data-set=guideCat]'), 'hospital');
    change(root.querySelector('[data-set=guideRadius]'), '10000');
    change(root.querySelector('[data-set=guideMax]'), '20');
    change(root.querySelector('[data-set=guideSort]'), 'name');
    for (const k of ['guideOnlyPhone', 'guideOnlyHours', 'guideEmergency']) { const b = root.querySelector(`[data-bool=${k}]`); b.checked = !b.checked; change(b); }
    expect(getSettings()).toMatchObject({ guideCat: 'hospital', guideRadius: 10000, guideMax: 20, guideSort: 'name', guideOnlyPhone: true, guideOnlyHours: true, guideEmergency: false });
    root.querySelector('[data-act=back]').click();
    expect(onBack).toHaveBeenCalled();
  });
});

describe('guide uses its settings', () => {
  beforeEach(() => localStorage.clear());
  it('starts with the saved category and radius', async () => {
    setSetting('guideCat', 'hospital'); setSetting('guideRadius', 10000);
    const { root, deps } = guide(); await flush(); await flush();
    expect(deps.fetchPlaces).toHaveBeenCalledWith('hospital', 1, 1, 10000);
    expect(root.querySelector('#cat').value).toBe('hospital');
    expect(root.querySelector('#radius').value).toBe('10000');
  });
  it('sorts by name, filters by phone/hours and limits results', async () => {
    setSetting('guideSort', 'name');
    let g = guide(); await flush(); await flush();
    expect(names(g.root)).toEqual(['أ مسجد', 'ب مسجد', 'ج مسجد']);
    setSetting('guideOnlyPhone', true);
    g = guide(); await flush(); await flush();
    expect(names(g.root)).toEqual(['ب مسجد', 'ج مسجد']);
    setSetting('guideOnlyHours', true);
    g = guide(); await flush(); await flush();
    expect(names(g.root)).toEqual(['ب مسجد']);
    setSetting('guideOnlyPhone', false); setSetting('guideOnlyHours', false); setSetting('guideMax', 10);
    setSetting('guideMax', 2);
    g = guide(); await flush(); await flush();
    expect(names(g.root)).toHaveLength(2);
  });
  it('can hide the emergency card and still lists places', async () => {
    setSetting('guideEmergency', false);
    const { root, deps } = guide(); await flush(); await flush();
    expect(root.querySelector('#emergency')).toBeNull();
    expect(deps.countryFromLocation).not.toHaveBeenCalled();
    expect(names(root).length).toBe(3);
  });
  it('has a settings button', async () => {
    expect(guide().root.querySelector('[data-act=guide-settings]')).not.toBeNull();
  });
});
