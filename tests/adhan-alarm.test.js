import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

const LN = { getPending: vi.fn(async () => ({ notifications: [] })), cancel: vi.fn(), schedule: vi.fn(), createChannel: vi.fn(async () => {}), deleteChannel: vi.fn(async () => {}) };
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: LN }));
vi.mock('@capacitor/core', () => ({ registerPlugin: () => ({ set: vi.fn() }) }));
vi.mock('../src/lib/permissions.js', () => ({ ensureAdhanPermissions: async () => true }));
vi.mock('../src/lib/prayer.js', async (orig) => ({
  ...(await orig()),
  fetchDay: vi.fn(async () => ({ times: { Fajr: '05:30', Sunrise: '07:00', Dhuhr: '12:30', Asr: '15:30', Maghrib: '18:00', Isha: '19:30' }, tz: null })),
}));
const { scheduleAdhan } = await import('../src/lib/scheduler.js');
const { setSetting } = await import('../src/lib/settings.js');
const run = async () => { await scheduleAdhan(33, -7, new Date(2026, 11, 20, 0, 1)); return LN.schedule.mock.calls[0][0].notifications; };

describe('the adhan is played by the app, not by the notification', () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); });
  it('marks only the real adhan alerts for the player', async () => {
    setSetting('preMinutes', 10);
    setSetting('alert', { Fajr: 'adhan', Dhuhr: 'soft', Sunrise: 'adhan' });
    const list = await run();
    const marked = list.filter((n) => n.extra?.adhan);
    expect(new Set(marked.map((n) => n.extra.prayer))).toEqual(new Set(['Fajr', 'Asr', 'Maghrib', 'Isha']));
    expect(marked.every((n) => n.id < 1000000000 && n.extra.onSilent === false && n.extra.stop)).toBe(true);
  });
  it('stays silent on a silent phone unless the user asks otherwise', async () => {
    setSetting('adhanOnSilent', true);
    expect((await run()).find((n) => n.extra?.adhan).extra.onSilent).toBe(true);
  });
  it('has a time slot for every phrase it shows', () => {
    const java = readFileSync('android/app/src/main/java/app/alrafeeq/AdhanActivity.java', 'utf8');
    const phrases = java.match(/PHRASES = \{([\s\S]*?)\};/)[1].split(',').filter((x) => x.trim());
    const times = [...java.match(/TIMES = \{([\s\S]*?)\n    \};/)[1].matchAll(/\{(\d+), (\d+)\}/g)].map((m) => [+m[1], +m[2]]);
    expect(times).toHaveLength(phrases.length);
    times.forEach(([from, to], i) => { expect(to).toBeGreaterThan(from); if (i) expect(from).toBeGreaterThan(times[i - 1][1]); });
  });
});

describe('the adhan is heard with the screen off', () => {
  it('does not target API 37, where Android 17 mutes sound started by a background alarm', () => {
    expect(readFileSync('android/variables.gradle', 'utf8')).toMatch(/targetSdkVersion = 36\b/);
    expect(readFileSync('android/app/build.gradle', 'utf8')).toContain('targetSdkVersion rootProject.ext.targetSdkVersion');
  });
});

describe('the adhan can always be silenced', () => {
  const java = (name) => readFileSync(`android/app/src/main/java/app/alrafeeq/${name}.java`, 'utf8');
  it('stops with a volume button, from any screen, and when its notification is swiped away', () => {
    expect(java('AdhanService')).toContain('onAdjustVolume');
    // without a callback Android drops the presses before they reach onAdjustVolume
    expect(java('AdhanService')).toContain('keys.setCallback(');
    expect(java('AdhanService')).toContain('android.media.VOLUME_CHANGED_ACTION');
    expect(java('AdhanService')).toContain('setDeleteIntent(stop)');
    expect(java('AdhanActivity')).toContain('KEYCODE_VOLUME_DOWN');
  });
});
