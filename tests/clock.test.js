import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { appNow, setAppTime, nudgeClock, resetClock, toInputValue, fromInputValue, clockOffsetMs } from '../src/lib/clock.js';
import { mountSettings } from '../src/ui/settings.js';
import { mountDashboard } from '../src/ui/dashboard.js';
import { getSettings, setSetting, setAdhan } from '../src/lib/settings.js';

describe('app clock', () => {
  beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 21, 10, 0, 0)); });
  afterEach(() => vi.useRealTimers());

  it('follows the phone by default', () => {
    expect(clockOffsetMs()).toBe(0);
    expect(appNow().getTime()).toBe(Date.now());
  });
  it('can be set to any date and time and keeps ticking from there', () => {
    setAppTime(new Date(2026, 11, 21, 10, 7, 30));
    expect(toInputValue(appNow())).toBe('2026-12-21T10:07:30');
    vi.advanceTimersByTime(5000);
    expect(toInputValue(appNow())).toBe('2026-12-21T10:07:35');
    setAppTime(new Date(2027, 0, 1, 0, 0, 0));
    expect(toInputValue(appNow())).toBe('2027-01-01T00:00:00');
  });
  it('nudge and reset', () => {
    nudgeClock(60); nudgeClock(-1);
    expect(getSettings().clockOffsetSec).toBe(59);
    resetClock();
    expect(getSettings().clockOffsetSec).toBe(0);
  });
  it('input value round-trip and bad input', () => {
    const d = new Date(2026, 5, 3, 4, 5, 6);
    expect(fromInputValue(toInputValue(d)).getTime()).toBe(d.getTime());
    expect(fromInputValue('2026-06-03T04:05').getSeconds()).toBe(0);
    expect(fromInputValue('')).toBeNull();
    setAppTime(null);
    expect(getSettings().clockOffsetSec).toBe(0);
  });
  it('the home clock shows the corrected time', () => {
    setAppTime(new Date(2026, 11, 21, 14, 30, 0));
    const root = document.createElement('div');
    const d = mountDashboard(root, { open() {}, getData: () => null });
    expect(root.querySelector('#d-time').textContent).toBe('14:30');
    d.stop();
  });

  describe('settings screen', () => {
    const mk = () => {
      const root = document.createElement('div');
      const onChange = vi.fn();
      mountSettings(root, { getSettings, setSetting, setAdhan, onChange, notif: null, searchCity: vi.fn(), saveLocation: vi.fn(), useGps: vi.fn(), getLabel: () => '', version: '1' });
      return { root, onChange };
    };
    it('applies a typed time, nudges and resets', () => {
      const { root, onChange } = mk();
      root.querySelector('#clock-input').value = '2026-12-21T12:00:00';
      root.querySelector('[data-act=clock-apply]').click();
      expect(toInputValue(appNow())).toBe('2026-12-21T12:00:00');
      expect(onChange).toHaveBeenCalledWith('clockOffsetSec');
      root.querySelector('[data-act=clock-nudge][data-s="60"]').click();
      expect(toInputValue(appNow())).toBe('2026-12-21T12:01:00');
      expect(root.querySelector('#clock-now').textContent).toBe('2026-12-21 12:01:00');
      root.querySelector('[data-act=clock-reset]').click();
      expect(getSettings().clockOffsetSec).toBe(0);
    });
  });
});
