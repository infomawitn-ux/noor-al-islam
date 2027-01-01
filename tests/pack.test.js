// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { packItems, packSize, hasPack, downloadPack } from '../src/lib/pack.js';
import { mountOfflinePack } from '../src/ui/offline-pack.js';
import { mountDashboard } from '../src/ui/dashboard.js';
import { setSetting } from '../src/lib/settings.js';

function fakeApi(saved = new Set(), meaning = { key: 'x' }) {
  return {
    SIZE_MB: { muyassar: 3, shafii: 3, hanafi: 8, hanbali: 13, maliki: 64, translation: 5 },
    translation: async () => meaning,
    hasTafsir: async (id) => saved.has(id),
    hasTranslation: async (k) => saved.has(k),
    downloadTafsir: vi.fn(async (id, p) => { p(100); saved.add(id); }),
    downloadTranslation: vi.fn(async (k, s, p) => { p(100); saved.add(k); }),
  };
}
const flush = () => new Promise((r) => setTimeout(r, 20));
beforeEach(() => { localStorage.clear(); setSetting('lang', 'ar'); });

describe('the two download packs', () => {
  it('weighs 11 and 96 megabytes with a translation, and 6 without', async () => {
    expect(packSize(await packItems('basic', fakeApi()))).toBe(11);
    expect(packSize(await packItems('full', fakeApi()))).toBe(96);
    expect(packSize(await packItems('basic', fakeApi(new Set(), null)))).toBe(6);
  });
  it('fetches only what is missing and ends at 100', async () => {
    const api = fakeApi(new Set(['muyassar']));
    const items = await packItems('basic', api);
    const seen = [];
    await downloadPack(items, (p) => seen.push(p));
    expect(api.downloadTafsir.mock.calls.map((c) => c[0])).toEqual(['shafii']);
    expect(api.downloadTranslation).toHaveBeenCalledOnce();
    expect(seen.at(-1)).toBe(100);
    expect(await hasPack(items)).toBe(true);
  });
  it('downloads nothing until the reader presses, then says it is saved', async () => {
    const root = document.createElement('div');
    const api = fakeApi();
    const done = vi.fn();
    mountOfflinePack(root, api, done);
    await flush();
    expect(api.downloadTafsir).not.toHaveBeenCalled();
    root.querySelector('[data-pack=basic]').click();
    await flush();
    expect(done).toHaveBeenCalled();
    expect(root.querySelector('[data-pack=basic]')).toBeNull();
    expect(root.querySelector('[data-pack=full]')).not.toBeNull();
  });
});

describe('the question on the home screen', () => {
  const mount = () => {
    const root = document.createElement('div');
    const open = vi.fn();
    const dash = mountDashboard(root, { open, getData: () => null });
    dash.render();
    return { root, open };
  };
  it('opens the choices, or goes away for good after "not now"', () => {
    const a = mount();
    a.root.querySelector('.offline-ask [data-open=offline-pack]').click();
    expect(a.open).toHaveBeenCalledWith('offline-pack');
    a.root.querySelector('[data-act=offline-later]').click();
    expect(a.root.querySelector('.offline-ask')).toBeNull();
    expect(mount().root.querySelector('.offline-ask')).toBeNull();
  });
});
