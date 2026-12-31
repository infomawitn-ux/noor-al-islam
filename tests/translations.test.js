import { describe, it, expect, beforeEach, vi } from 'vitest';
import { listTranslations, fetchSura, chooseTranslation } from '../src/lib/translations.js';
import { mountQuran } from '../src/ui/quran.js';
import { setSetting } from '../src/lib/settings.js';
import { mini } from './fixtures/mini-quran.js';

const list = [{ key: 'italian_rwwad', lang: 'it', title: 'Italiano', version: '1.0', dir: 'ltr' }, { key: 'urdu_junagarhi', lang: 'ur', title: 'Urdu', version: '1.1', dir: 'rtl' }];
const ok = (body) => ({ ok: true, json: async () => body });

describe('translations of the meanings', () => {
  beforeEach(() => { localStorage.clear(); vi.unstubAllGlobals(); });
  it('reads the list and a surah from QuranEnc and keeps them', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(ok({ translations: [{ key: 'italian_rwwad', language_iso_code: 'it', title: 'Italiano', version: '1.0', direction: 'ltr' }] }))
      .mockResolvedValueOnce(ok({ result: [{ aya: '1', translation: 'Di\u2019', footnotes: '[1] nota' }] })));
    expect((await listTranslations())[0]).toEqual({ ...list[0] });
    expect((await fetchSura('italian_rwwad', 112))[1]).toEqual({ text: 'Di\u2019', notes: '[1] nota' });
    expect((await listTranslations()).map((x) => x.lang)).toEqual(['it', 'ru', 'ms', 'ko']);
    await fetchSura('italian_rwwad', 112);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[1][0]).toBe('https://quranenc.com/api/v1/translation/sura/italian_rwwad/112');
  });
  it('adds the published translations the list leaves out', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ translations: [] })));
    expect((await listTranslations()).map((x) => x.key)).toEqual(['italian_rwwad', 'russian_rwwad', 'malay_basumayyah', 'korean_rwwad']);
  });
  it('follows the phone language on automatic, and can be chosen or switched off', () => {
    vi.stubGlobal('navigator', { language: 'it-IT' });
    expect(chooseTranslation(list, 'auto').key).toBe('italian_rwwad');
    expect(chooseTranslation(list, 'urdu_junagarhi').key).toBe('urdu_junagarhi');
    expect(chooseTranslation(list, 'off')).toBeNull();
    setSetting('lang', 'ar');
    expect(chooseTranslation(list, 'auto')).toBeNull();
  });
  it('shows the meaning under each ayah with its source, unchanged', async () => {
    const translations = { current: async () => list[0], sura: vi.fn(async () => ({ 1: { text: 'uno <b>', notes: 'nota' }, 2: { text: 'due', notes: '' } })) };
    const root = document.createElement('div');
    mountQuran(root, { quran: mini, player: { playRange: vi.fn(), stop: vi.fn() }, fetchTafsir: vi.fn(), translations });
    root.querySelector('.surah-row[data-n="1"]').click();
    await vi.waitFor(() => expect(root.querySelector('.ayah[data-g="2"] .meaning-text').textContent).toBe('due'));
    expect(root.querySelector('.ayah[data-g="1"] .meaning-text').textContent).toBe('uno <b>');
    expect(root.querySelector('.ayah[data-g="1"] details').textContent).toContain('nota');
    expect(root.querySelector('.meaning-source').textContent).toContain('QuranEnc.com');
    expect(translations.sura).toHaveBeenCalledTimes(1);
  });
});
