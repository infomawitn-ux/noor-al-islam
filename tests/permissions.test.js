import { describe, it, expect, vi } from 'vitest';
import { ensureAdhanPermissions } from '../src/lib/permissions.js';

const plugin = (display, exact) => ({
  checkPermissions: vi.fn().mockResolvedValue({ display }),
  requestPermissions: vi.fn().mockResolvedValue({ display: 'granted' }),
  checkExactNotificationSetting: vi.fn().mockResolvedValue({ exact_alarm: exact }),
  changeExactNotificationSetting: vi.fn().mockResolvedValue({ exact_alarm: 'granted' }),
});

describe('ensureAdhanPermissions', () => {
  it('requests notification permission when prompt', async () => {
    const p = plugin('prompt', 'granted');
    expect(await ensureAdhanPermissions(p)).toBe(true);
    expect(p.requestPermissions).toHaveBeenCalled();
  });
  it('returns false when denied', async () => {
    const p = plugin('denied', 'granted');
    p.requestPermissions.mockResolvedValue({ display: 'denied' });
    expect(await ensureAdhanPermissions(p)).toBe(false);
  });
  it('asks for exact alarm setting when not granted', async () => {
    const p = plugin('granted', 'denied');
    await ensureAdhanPermissions(p);
    expect(p.changeExactNotificationSetting).toHaveBeenCalled();
  });
  it('does not ask again when everything is granted', async () => {
    const p = plugin('granted', 'granted');
    expect(await ensureAdhanPermissions(p)).toBe(true);
    expect(p.requestPermissions).not.toHaveBeenCalled();
    expect(p.changeExactNotificationSetting).not.toHaveBeenCalled();
  });
});
