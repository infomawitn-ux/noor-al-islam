import { describe, it, expect, beforeEach, vi } from 'vitest';
import { compareVersions, checkUpdate, LATEST_APK } from '../src/lib/update.js';
import { mountDashboard } from '../src/ui/dashboard.js';

const api = (tag, ok = true) => vi.fn().mockResolvedValue({ ok, json: async () => ({ tag_name: tag }) });

describe('update check', () => {
  beforeEach(() => localStorage.clear());
  it('compares versions numerically', () => {
    expect(compareVersions('1.0.10', '1.0.9')).toBe(1);
    expect(compareVersions('v1.0.16', '1.0.16')).toBe(0);
    expect(compareVersions('1.0.2', '1.1.0')).toBe(-1);
    expect(compareVersions('2', '1.9.9')).toBe(1);
  });
  it('offers a newer release with the permanent download link', async () => {
    expect(await checkUpdate('1.0.16', api('v1.0.17'))).toEqual({ version: '1.0.17', url: LATEST_APK });
    expect(LATEST_APK).toContain('/releases/latest/download/');
  });
  it('nothing when up to date, ahead, offline, failing or garbage', async () => {
    expect(await checkUpdate('1.0.16', api('v1.0.16'))).toBeNull();
    localStorage.clear();
    expect(await checkUpdate('1.0.17', api('v1.0.16'))).toBeNull();
    localStorage.clear();
    expect(await checkUpdate('1.0.16', vi.fn().mockRejectedValue(new Error('off')))).toBeNull();
    expect(await checkUpdate('1.0.16', api('v9', false))).toBeNull();
    expect(await checkUpdate('1.0.16', api('latest-build'))).toBeNull();
    expect(await checkUpdate('', api('v9'))).toBeNull();
  });
  it('asks GitHub at most once per few hours and sends no user data', async () => {
    const f = api('v1.0.20');
    await checkUpdate('1.0.16', f); await checkUpdate('1.0.16', f);
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][0]).toBe('https://api.github.com/repos/infomawitn-ux/noor-al-islam/releases/latest');
    expect(JSON.stringify(f.mock.calls[0][1])).not.toMatch(/lat|lon|@/);
  });
});

describe('update banner', () => {
  beforeEach(() => localStorage.clear());
  const up = { version: '1.0.17', url: LATEST_APK };
  it('shows a link to the permanent APK and can be dismissed', () => {
    const root = document.createElement('div');
    const dismissUpdate = vi.fn();
    const d = mountDashboard(root, { open() {}, getData: () => null, getUpdate: () => up, dismissUpdate });
    expect(root.querySelector('.update').textContent).toContain('1.0.17');
    expect(root.querySelector('a.update-go').href).toBe(LATEST_APK);
    root.querySelector('[data-act=update-later]').click();
    expect(dismissUpdate).toHaveBeenCalledWith('1.0.17');
    expect(root.querySelector('.update')).toBeNull();
    d.stop();
  });
  it('no banner when there is no update', () => {
    const root = document.createElement('div');
    const d = mountDashboard(root, { open() {}, getData: () => null, getUpdate: () => null });
    expect(root.querySelector('.update')).toBeNull();
    d.stop();
  });
});

import { checkUpdateNow } from '../src/lib/update.js';
import { mountSettings } from '../src/ui/settings.js';
import { getSettings, setSetting, setAdhan } from '../src/lib/settings.js';

describe('check for updates now', () => {
  const rel = (tag, ok = true) => vi.fn(async () => ({ ok, json: async () => ({ tag_name: tag }) }));
  it('ignores the cache and says new / current / error', async () => {
    localStorage.clear();
    const f1 = rel('v1.0.30');
    expect((await checkUpdateNow('1.0.26', f1)).state).toBe('new');
    const f2 = rel('v1.0.26');
    expect((await checkUpdateNow('1.0.26', f2)).state).toBe('current');
    expect(f2).toHaveBeenCalledTimes(1); // asked again although the first answer was cached
    expect((await checkUpdateNow('1.0.26', rel('v9', false))).state).toBe('error');
    expect((await checkUpdateNow('1.0.26', vi.fn(async () => { throw new Error('offline'); }))).state).toBe('error');
    expect((await checkUpdateNow('1.0.26', rel('banana'))).state).toBe('error');
  });
  it('the settings button shows each result', async () => {
    for (const [r, text] of [[{ state: 'new', update: { version: '1.0.30' } }, '1.0.30'], [{ state: 'current' }, 'أحدث إصدار'], [{ state: 'error' }, 'تعذر التحقق']]) {
      document.body.innerHTML = '';
      const root = document.createElement('div'); document.body.appendChild(root);
      mountSettings(root, { getSettings, setSetting, setAdhan, onChange() {}, notif: null, searchCity: async () => [], saveLocation() {}, useGps: async () => null, getLabel: () => '', version: '1.0.26', checkNow: vi.fn(async () => r) });
      root.querySelector('[data-act=check-update]').click();
      await vi.waitFor(() => expect(root.querySelector('#update-status').textContent).toContain(text));
    }
  });
});

describe('update button downloads inside the app', () => {
  it('hands the link to the app downloader and says what to do next; a failure points to the browser', async () => {
    const mount = (downloadUpdate) => {
      document.body.innerHTML = '';
      const root = document.createElement('div'); document.body.appendChild(root);
      mountDashboard(root, { open() {}, getData: () => null, getUpdate: () => ({ version: '9.9.9', url: LATEST_APK }), downloadUpdate });
      return root;
    };
    const ok = vi.fn(async () => {});
    let root = mount(ok);
    root.querySelector('.update-go').click();
    await vi.waitFor(() => expect(root.querySelector('.update span').textContent).toContain('الإشعار'));
    expect(ok).toHaveBeenCalledWith(LATEST_APK, '9.9.9');
    root = mount(vi.fn(async () => { throw new Error('x'); }));
    root.querySelector('.update-go').click();
    await vi.waitFor(() => expect(root.querySelector('.update span').textContent).toContain('متصفح'));
  });
  it('follows one download with its progress instead of starting another on each press', async () => {
    document.body.innerHTML = '';
    const root = document.createElement('div'); document.body.appendChild(root);
    const states = [{ state: 'started' }, { state: 'running', percent: 40 }, { state: 'ready' }];
    const download = vi.fn(async () => states.shift());
    mountDashboard(root, { open() {}, getData: () => null, getUpdate: () => ({ version: '9.9.9', url: LATEST_APK }), downloadUpdate: download, updatePollMs: 1 });
    root.querySelector('.update-go').click();
    root.querySelector('.update-go').click();
    await vi.waitFor(() => expect(root.querySelector('.update-go').textContent).toBe('تثبيت'));
    expect(download).toHaveBeenCalledTimes(3);
    expect(download).toHaveBeenCalledWith(LATEST_APK, '9.9.9');
  });
  it('native side: plugin registered, only this repository can be downloaded', async () => {
    const { readFileSync } = await import('node:fs');
    expect(readFileSync('android/app/src/main/java/app/alrafeeq/MainActivity.java', 'utf8')).toContain('AppUpdatePlugin.class');
    expect(readFileSync('android/app/src/direct/java/app/alrafeeq/AppUpdatePlugin.java', 'utf8')).toContain('https://github.com/infomawitn-ux/noor-al-islam/');
  });
});
