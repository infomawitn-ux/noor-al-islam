import { describe, it, expect, beforeEach, vi } from 'vitest';
import { showAdhanScreen } from '../src/ui/adhan-screen.js';
import { buildSchedule } from '../src/lib/scheduler.js';
import { mountPrayerSettings } from '../src/ui/prayer-settings.js';
import { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings } from '../src/lib/settings.js';
import { readFileSync } from 'node:fs';

const times = { Fajr: '05:30', Sunrise: '07:00', Dhuhr: '12:30', Asr: '15:30', Maghrib: '18:00', Isha: '19:30' };
const days = [{ date: new Date(2026, 11, 20), times }];
const early = new Date(2026, 11, 20, 0, 1);

describe('full-screen adhan', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; });

  it('only full adhan alerts ask for the full screen, never reminders, sunrise or quiet-hours vibration', () => {
    const on = buildSchedule(days, early, null, { screen: true, pre: 10, iqamaBy: { Fajr: 10 }, alerts: { Fajr: 'adhan', Dhuhr: 'soft', Asr: 'vibrate', Maghrib: 'adhan', Isha: 'adhan', Sunrise: 'soft' }, quiet: { on: true, from: '19:00', to: '20:00', keepFajr: false } });
    const adhan = on.filter((x) => !x.pre && !x.iqama);
    expect(adhan.filter((x) => x.screen).map((x) => x.name)).toEqual(['Fajr', 'Maghrib']);
    expect(on.filter((x) => x.pre || x.iqama).some((x) => x.screen)).toBe(false);
    expect(buildSchedule(days, early, null, {}).some((x) => x.screen)).toBe(false);
  });

  it('the overlay names the prayer, has a stop button that calls back, and replaces an older overlay', () => {
    const onClose = vi.fn();
    showAdhanScreen('Maghrib', { onClose });
    showAdhanScreen('Fajr', { onClose });
    expect(document.querySelectorAll('#adhan-overlay')).toHaveLength(1);
    expect(document.getElementById('adhan-overlay').textContent).toMatch(/Fajr|الفجر/);
    document.querySelector('[data-act=adhan-stop]').click();
    expect(document.getElementById('adhan-overlay')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('settings: the option is on by default, saved when ticked, and the permission button shows only in the app', () => {
    const mount = (notif) => { const root = document.createElement('div'); document.body.appendChild(root); const onChange = vi.fn(); mountPrayerSettings(root, { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, onChange, onBack() {}, notif }); return { root, onChange }; };
    expect(getSettings().adhanScreen).toBe(true);
    setSetting('adhanScreen', false);
    const web = mount(null);
    expect(web.root.querySelector('[data-act=screen-perm]')).toBeNull();
    const box = web.root.querySelector('[data-bool=adhanScreen]'); box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true }));
    expect(getSettings().adhanScreen).toBe(true);
    expect(web.onChange).toHaveBeenCalledWith('adhanScreen');
  });

  it('the permission button opens the Android page only when it is not allowed yet', async () => {
    const mk = (allowed) => ({ check: async () => '', request: async () => true, test: async () => true, screen: { status: vi.fn(async () => allowed), open: vi.fn() } });
    for (const allowed of [false, true]) {
      document.body.innerHTML = '';
      const notif = mk(allowed);
      const root = document.createElement('div'); document.body.appendChild(root);
      mountPrayerSettings(root, { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, onChange() {}, onBack() {}, notif });
      root.querySelector('[data-act=screen-perm]').click();
      await vi.waitFor(() => expect(notif.screen.status).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 0));
      expect(notif.screen.open).toHaveBeenCalledTimes(allowed ? 0 : 1);
    }
  });

  it('native side: permission declared, lock-screen handling only for prayer alerts, plugin registered, patch present', () => {
    const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
    expect(manifest).toContain('android.permission.USE_FULL_SCREEN_INTENT');
    const main = readFileSync('android/app/src/main/java/app/alrafeeq/MainActivity.java', 'utf8');
    expect(main).toContain('registerPlugin(AdhanScreenPlugin.class)');
    expect(main).toMatch(/hasExtra\("LocalNotificationId"\)/);
    expect(main).toContain('setShowWhenLocked(true)');
    const patch = readFileSync('scripts/patch-local-notifications.mjs', 'utf8');
    expect(patch).toContain('setFullScreenIntent');
    expect(JSON.parse(readFileSync('package.json', 'utf8')).scripts.postinstall).toContain('patch-local-notifications');
  });

  it('preview plays the adhan right away from the app and stopping it silences it', () => {
    const played = []; const paused = [];
    vi.stubGlobal('Audio', class { constructor(src) { this.src = src; } play() { played.push(this.src); return Promise.resolve(); } pause() { paused.push(this.src); } });
    const root = document.createElement('div'); document.body.appendChild(root);
    mountPrayerSettings(root, { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, onChange() {}, onBack() {}, notif: null });
    root.querySelector('[data-act=preview]').click();
    expect(document.getElementById('adhan-overlay')).not.toBeNull();
    expect(played).toEqual(['./adhan.ogg']);
    document.querySelector('[data-act=adhan-stop]').click();
    expect(paused).toEqual(['./adhan.ogg']);
    expect(document.getElementById('adhan-overlay')).toBeNull();
    expect(readFileSync('public/adhan.ogg').length).toBe(readFileSync('android/app/src/main/res/raw/adhan.ogg').length);
    vi.unstubAllGlobals();
  });

  it('the notification test waits as long as the user chose, so they can lock the phone first', async () => {
    const notif = { check: async () => '', request: async () => true, test: vi.fn(async () => true) };
    const root = document.createElement('div'); document.body.appendChild(root);
    mountPrayerSettings(root, { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, onChange() {}, onBack() {}, notif });
    const sel = root.querySelector('#test-delay');
    expect([...sel.options].map((o) => o.value)).toEqual(['5', '30', '60']);
    sel.value = '60';
    root.querySelector('[data-act=test]').click();
    await vi.waitFor(() => expect(notif.test).toHaveBeenCalledWith(60));
  });

  it('when the sound cannot play, the page says so instead of staying silent', async () => {
    vi.stubGlobal('Audio', class { play() { return Promise.reject({ name: 'NotAllowedError' }); } pause() {} });
    showAdhanScreen('Fajr', { play: true });
    await vi.waitFor(() => expect(document.querySelector('.adhan-err').textContent).toContain('NotAllowedError'));
    vi.unstubAllGlobals();
  });
});

describe('a real alert', () => {
  it('closes itself after the adhan is over, so the screen can go off', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    showAdhanScreen('Fajr', { onClose, autoCloseMs: 170000 });
    vi.advanceTimersByTime(154000);
    expect(onClose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(20000);
    expect(onClose).toHaveBeenCalledOnce();
    expect(document.getElementById('adhan-overlay')).toBeNull();
    vi.useRealTimers();
  });
  it('the test alert does not claim it is Fajr', () => {
    const { el, close } = showAdhanScreen('test');
    expect(el.querySelector('.adhan-now').textContent).toBe('تجربة الأذان');
    close();
  });
  it('the plugin does not remove the sounding notification when the app opens for it', async () => {
    const { readFileSync } = await import('node:fs');
    const kt = readFileSync('node_modules/@capacitor/local-notifications/android/src/main/kotlin/com/capacitorjs/plugins/localnotifications/LocalNotificationManager.kt', 'utf8');
    expect(kt).toContain('if (!fullScreen) dismissVisibleNotification(notificationId)');
  });
});

describe('the preview button on the phone', () => {
  it('uses the same native player as a real alert, not the web page', async () => {
    document.body.innerHTML = '<div id="p"></div>';
    const notif = { preview: vi.fn(async () => {}), test: vi.fn() };
    mountPrayerSettings(document.querySelector('#p'), { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, onChange() {}, onBack() {}, notif });
    document.querySelector('[data-act=preview]').click();
    await Promise.resolve();
    expect(notif.preview).toHaveBeenCalledOnce();
    expect(document.getElementById('adhan-overlay')).toBeNull();
  });
});
