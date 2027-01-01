import { describe, it, expect, beforeEach, vi } from 'vitest';
import { storeClear, storeGet, storeSet, moveLargeCache } from '../src/lib/store.js';
import { downloadTafsir, downloadTranslation, downloadAudio, hasTafsir, hasAudio, removeTafsir, removeAllAudio, countAudio, savedSound } from '../src/lib/offline.js';
import { fetchTafsir } from '../src/lib/tafsir.js';
import { fetchSura } from '../src/lib/translations.js';
import { createPlayer } from '../src/lib/audio.js';

const ok = (body) => ({ ok: true, status: 200, json: async () => body });
const offline = () => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));

describe('download once, then no internet', () => {
  beforeEach(async () => { localStorage.clear(); await storeClear(); vi.unstubAllGlobals(); });

  it('keeps a whole school tafsir, walking back over an ayah it explains with the one before', async () => {
    vi.stubGlobal('fetch', vi.fn(async (u) => ok([{ ayah: 1, text: '(p-٥)نص ' + u.split('/').at(-1) }])));
    const seen = [];
    await downloadTafsir('hanafi', (p) => seen.push(p));
    expect(fetch).toHaveBeenCalledTimes(114);
    expect(seen.at(-1)).toBe(100);
    offline();
    expect(await fetchTafsir({ global: 8, surah: 2, numberInSurah: 1 }, 'hanafi')).toBe('نص 2.json');
    expect(await fetchTafsir({ global: 9, surah: 2, numberInSurah: 2 }, 'hanafi')).toContain('الآية 1');
    await removeTafsir('hanafi');
    expect(await hasTafsir('hanafi')).toBe(false);
    await expect(fetchTafsir({ global: 8, surah: 2, numberInSurah: 1 }, 'hanafi')).rejects.toThrow('التفسير غير متاح بدون اتصال');
  });

  it('does not call a half downloaded book complete, and carries on where it stopped', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => { if (++calls > 20) throw new Error('net'); return ok([{ ayah: 1, text: 'نص' }]); }));
    await expect(downloadTafsir('hanbali')).rejects.toThrow();
    expect(await hasTafsir('hanbali')).toBe(false);
    vi.stubGlobal('fetch', vi.fn(async () => ok([{ ayah: 1, text: 'نص' }])));
    await downloadTafsir('hanbali');
    expect(fetch.mock.calls.length).toBeLessThan(114);
    expect(await hasTafsir('hanbali')).toBe(true);
  });

  it('takes Muyassar in one request', async () => {
    const surahs = Array.from({ length: 114 }, (_, i) => ({ number: i + 1, ayahs: [{ numberInSurah: 1, text: 'تفسير' }] }));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ data: { surahs } })));
    await downloadTafsir('muyassar');
    expect(fetch.mock.calls.map((c) => c[0])).toEqual(['https://api.alquran.cloud/v1/quran/ar.muyassar']);
  });

  it('keeps a translation of the meanings', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ok({ result: [{ aya: '1', translation: 'Di\u2019', footnotes: '' }] })));
    await downloadTranslation('italian_rwwad', fetchSura);
    offline();
    expect((await fetchSura('italian_rwwad', 112))[1].text).toBe('Di\u2019');
  });

  it('keeps the recitation of a surah and plays it from the phone', async () => {
    const get = vi.fn(async () => new Blob(['mp3']));
    await downloadAudio('ar.alafasy', 112, [6222, 6223], null, get);
    expect(await hasAudio('ar.alafasy', 112)).toBe(true);
    expect(await countAudio()).toBe(1);
    URL.createObjectURL = vi.fn(() => 'blob:here'); URL.revokeObjectURL = vi.fn();
    const audio = { addEventListener: () => {}, play: vi.fn(async () => {}), pause: () => {} };
    createPlayer(() => audio, savedSound).playRange('ar.alafasy', 6222, 6222);
    await vi.waitFor(() => expect(audio.src).toBe('blob:here'));
    await removeAllAudio();
    expect(await countAudio()).toBe(0);
  });

  it('moves what earlier versions kept in the small storage', async () => {
    localStorage.setItem('rf:tafsir2:muyassar:8', JSON.stringify({ v: 'قديم', exp: 1 }));
    localStorage.setItem('rf:qe:english_rwwad:1', JSON.stringify({ v: { 1: { text: 'x' } }, exp: 1 }));
    localStorage.setItem('rf:qe:list', JSON.stringify({ v: [], exp: 1 }));
    localStorage.setItem('rf:prefs', '{}');
    await moveLargeCache();
    expect(Object.keys(localStorage).sort()).toEqual(['rf:prefs', 'rf:qe:list']);
    offline();
    expect(await fetchTafsir({ global: 8, surah: 2, numberInSurah: 1 }, 'muyassar')).toBe('قديم');
    expect((await storeGet('qe:english_rwwad:1')).v[1].text).toBe('x');
    await storeSet('x', 1);
  });
});

describe('screens that need the internet say so', () => {
  it('shows the notice only without internet, and only on those screens', async () => {
    const { netNote } = await import('../src/lib/online.js');
    document.body.innerHTML = '<section id="scan"></section><section id="quran"></section>';
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const [scan, quran] = document.querySelectorAll('section');
    netNote(scan); netNote(scan); netNote(quran);
    expect(scan.querySelectorAll('.net-note')).toHaveLength(1);
    expect(quran.querySelector('.net-note')).toBeNull();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    netNote(scan);
    expect(scan.querySelector('.net-note')).toBeNull();
    vi.restoreAllMocks();
  });
});

describe('a file the first tafsir server refuses', () => {
  it('comes from the backup copy of the same version', async () => {
    await storeClear(); localStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ ok: false, status: 403 }).mockResolvedValueOnce(ok({ text: 'نص' })));
    expect(await fetchTafsir({ global: 8, surah: 2, numberInSurah: 1 }, 'hanafi')).toBe('نص');
    expect(fetch.mock.calls[1][0]).toMatch(/^https:\/\/raw\.githubusercontent\.com\/spa5k\/tafsir_api\/[0-9a-f]{40}\/tafsir\/tafsir-al-nasafi\/2\/1\.json$/);
    vi.unstubAllGlobals();
  });
});
