import { describe, it, expect, vi, beforeEach } from 'vitest';

const LN = {
  pending: [],
  getPending: vi.fn(async () => ({ notifications: LN.pending })),
  cancel: vi.fn(async () => {}),
  schedule: vi.fn(async () => {}),
  createChannel: vi.fn(async () => {}),
  deleteChannel: vi.fn(async () => {}),
};
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: LN }));
const Q = { set: vi.fn(async () => {}) };
vi.mock('@capacitor/core', () => ({ registerPlugin: () => Q }));
vi.mock('../src/lib/permissions.js', () => ({ ensureAdhanPermissions: async () => true }));
let failFrom = Infinity;
let calls = 0;
vi.mock('../src/lib/prayer.js', async (orig) => ({
  ...(await orig()),
  fetchDay: vi.fn(async () => {
    if (calls++ >= failFrom) throw new Error('offline');
    return { times: { Fajr: '05:30', Dhuhr: '12:30', Asr: '15:30', Maghrib: '18:00', Isha: '19:30' }, tz: null };
  }),
}));

const { scheduleAdhan, SCHEDULE_DAYS, QUEUE_DAYS } = await import('../src/lib/scheduler.js');
const now = new Date(2026, 11, 20, 0, 1);

describe('scheduling reliability', () => {
  beforeEach(() => { localStorage.clear(); calls = 0; failFrom = Infinity; LN.pending = []; vi.clearAllMocks(); });

  it('sets alarms two weeks ahead', async () => {
    expect(SCHEDULE_DAYS).toBe(14);
    const n = await scheduleAdhan(33, -7, now);
    expect(n).toBe(14 * 5);
    expect(LN.schedule.mock.calls[0][0].notifications).toHaveLength(70);
  });

  it('hands Android a year of alerts, sorted, so it can renew them alone', async () => {
    await scheduleAdhan(33, -7, now);
    const [{ days, notifications }] = Q.set.mock.calls[0];
    expect(days).toBe(14);
    expect(notifications).toHaveLength(QUEUE_DAYS * 5);
    const at = notifications.map((n) => Date.parse(n.schedule.at));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(new Set(notifications.map((n) => n.id)).size).toBe(notifications.length);
    expect(notifications[0].channelId).toBe('adhan-v4');
  });

  it('turning every alert off empties the list too', async () => {
    const { setSetting } = await import('../src/lib/settings.js');
    setSetting('alert', { Fajr: 'off', Dhuhr: 'off', Asr: 'off', Maghrib: 'off', Isha: 'off', Sunrise: 'off' });
    LN.pending = [{ id: 1 }];
    expect(await scheduleAdhan(33, -7, now)).toBe(0);
    expect(Q.set.mock.calls[0][0].notifications).toEqual([]);
  });

  it('a failed network does not shrink an existing schedule', async () => {
    LN.pending = Array.from({ length: 60 }, (_, i) => ({ id: i }));
    failFrom = 1; // only today comes back
    expect(await scheduleAdhan(33, -7, now)).toBe(0);
    expect(LN.cancel).not.toHaveBeenCalled();
    expect(LN.schedule).not.toHaveBeenCalled();
  });

  it('but a first schedule with little data is still better than none', async () => {
    failFrom = 1;
    expect(await scheduleAdhan(33, -7, now)).toBeGreaterThan(0);
  });

  it('replaces the old alarms when enough days came back', async () => {
    LN.pending = [{ id: 1 }];
    failFrom = 5;
    expect(await scheduleAdhan(33, -7, now)).toBe(25);
    expect(LN.cancel).toHaveBeenCalledTimes(1);
  });
});
