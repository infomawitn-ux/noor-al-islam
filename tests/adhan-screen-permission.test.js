import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getSettings, setSetting, setAlert } from '../src/lib/settings.js';
import { mountDashboard } from '../src/ui/dashboard.js';

const tick = () => new Promise((r) => setTimeout(r));
function mount(allowed) {
  const root = document.createElement('div');
  const openScreenSettings = vi.fn();
  const screenAllowed = vi.fn(async () => allowed.value);
  const view = mountDashboard(root, { open: vi.fn(), getData: () => null, screenAllowed, openScreenSettings });
  return { root, view, openScreenSettings, banner: () => root.querySelector('.screen-ask') };
}

describe('the adhan page on every phone', () => {
  beforeEach(() => localStorage.clear());
  it('is on unless the user switched it off', () => {
    expect(getSettings().adhanScreen).toBe(true);
  });
  it('asks for the permission Android withholds, and stops asking once it is given', async () => {
    const allowed = { value: false };
    const m = mount(allowed); await tick();
    expect(m.banner()).not.toBeNull();
    m.banner().querySelector('button').click();
    expect(m.openScreenSettings).toHaveBeenCalled();
    allowed.value = true;
    document.dispatchEvent(new Event('visibilitychange')); await tick(); // back from the settings page
    expect(m.banner()).toBeNull();
  });
  it('does not ask a user who does not want the page or has no adhan', async () => {
    setSetting('adhanScreen', false);
    const off = mount({ value: false }); await tick();
    expect(off.banner()).toBeNull();
    localStorage.clear();
    for (const p of ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']) setAlert(p, 'soft');
    const soft = mount({ value: false }); await tick();
    expect(soft.banner()).toBeNull();
  });
});
