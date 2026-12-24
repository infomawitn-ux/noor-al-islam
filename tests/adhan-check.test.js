import { describe, it, expect, vi } from 'vitest';
import { mountAdhanCheck } from '../src/ui/adhan-check.js';
import { rearmReason } from '../src/lib/scheduler.js';

describe('when the alarms are set again', () => {
  const base = { force: false, moved: false, storedDay: 'today', day: 'today', armed: true };
  it('sets them again on every start of the app, even the same day', () => {
    expect(rearmReason({ ...base, armed: false })).toBe('launch');
    expect(rearmReason(base)).toBeNull();
    expect(rearmReason({ ...base, storedDay: 'yesterday' })).toBe('change');
    expect(rearmReason({ ...base, moved: true })).toBe('change');
    expect(rearmReason({ ...base, force: true, armed: false })).toBe('change');
  });
});

const good = { notifications: true, exact: true, battery: true, fullScreen: true, channel: true, volume: 5, ringer: true, dnd: false, expected: 5, armed: 5, nextAt: Date.now() + 3600e3 };
const mk = async (status) => {
  const deps = { status: vi.fn(async () => status), open: vi.fn(), rearm: vi.fn(async () => {}), test: vi.fn(async () => true), done: vi.fn() };
  const root = document.createElement('div');
  await mountAdhanCheck(root, deps);
  return { root, deps };
};

describe('adhan check screen', () => {
  it('shows no fix buttons when everything is right', async () => {
    const { root } = await mk(good);
    expect(root.querySelectorAll('[data-open-setting]')).toHaveLength(0);
    expect(root.querySelectorAll('.check.ok')).toHaveLength(7);
  });
  it('offers a fix for each problem, including lost alarms and a silent phone', async () => {
    const { root, deps } = await mk({ ...good, exact: false, battery: false, ringer: false, armed: 0 });
    expect([...root.querySelectorAll('[data-open-setting]')].map((b) => b.dataset.openSetting)).toEqual(['exact', 'battery', 'sound']);
    expect(root.querySelectorAll('.check.bad')).toHaveLength(4);
    root.querySelector('[data-open-setting=battery]').click();
    expect(deps.open).toHaveBeenCalledWith('battery');
    root.querySelector('[data-act=rearm]').click();
    expect(deps.rearm).toHaveBeenCalled();
  });
});
