import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TAFSIRS, fetchTafsir, tafsirById } from '../src/lib/tafsir.js';
import { loadPrefs } from '../src/lib/qprefs.js';

const ayah = { global: 8, surah: 2, numberInSurah: 1 };
const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const no = { ok: false, status: 404 };

describe('tafsir', () => {
  beforeEach(async () => { await (await import('../src/lib/store.js')).storeClear(); });
  beforeEach(() => localStorage.clear());
  it('offers one tafsir for each of the four schools, and a short one', () => {
    expect(TAFSIRS.map((x) => x.id)).toEqual(['hanafi', 'maliki', 'shafii', 'hanbali', 'muyassar']);
  });
  it('gets a school tafsir by surah and ayah from a fixed version of the source', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ text: '(p-٢٥)نص (p-277)التفسير' })));
    expect(await fetchTafsir(ayah, 'hanbali')).toBe('نص التفسير');
    expect(fetch.mock.calls[0][0]).toMatch(/tafsir_api@[0-9a-f]{40}\/tafsir\/tafsir-ibn-al-jawzi\/2\/1\.json$/);
    await fetchTafsir(ayah, 'hanbali');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('gets Jalalayn and Muyassar by the running ayah number', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ data: { text: 'تفسير' } })));
    await fetchTafsir(ayah, 'shafii');
    await fetchTafsir(ayah, 'muyassar');
    expect(fetch.mock.calls.map((c) => c[0])).toEqual(['https://api.alquran.cloud/v1/ayah/8/ar.jalalayn', 'https://api.alquran.cloud/v1/ayah/8/ar.muyassar']);
  });
  it('says so when the text shown is under an earlier ayah', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(no).mockResolvedValueOnce(ok({ text: 'نص' })));
    const out = await fetchTafsir({ global: 89, surah: 2, numberInSurah: 82 }, 'hanafi');
    expect(out).toContain('الآية 81');
    expect(out).toContain('نص');
  });
  it('says the book has nothing on the ayah rather than showing another one', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(no));
    expect(await fetchTafsir(ayah, 'hanafi')).toBe('لا يوجد في هذا الكتاب نص لهذه الآية.');
  });
  it('clear error offline with no cache', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));
    await expect(fetchTafsir(ayah, 'maliki')).rejects.toThrow('التفسير غير متاح بدون اتصال');
  });
  it('moves an older saved choice to its school, and falls back for a removed one', () => {
    for (const [old, now] of [['ar.jalalayn', 'shafii'], ['ar.qurtubi', 'maliki'], ['ar.waseet', 'muyassar'], ['ar.muyassar', 'muyassar']]) {
      localStorage.setItem('rf:prefs', JSON.stringify({ tafsir: old }));
      expect(loadPrefs().tafsir).toBe(now);
    }
    expect(tafsirById('nothing').id).toBe('muyassar');
  });
});
