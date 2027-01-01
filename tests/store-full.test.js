import { describe, it, expect, vi } from 'vitest';

// a phone with no room left: saving fails, reading what is online must not
vi.mock('../src/lib/store.js', () => ({
  storeGet: async () => undefined,
  storeSet: async () => { throw new Error('QuotaExceededError'); },
  storeKeys: async () => [],
  storeDelete: async () => {},
}));

const ok = (body) => ({ ok: true, status: 200, json: async () => body });

describe('a phone whose storage is full', () => {
  it('still shows the tafsir and the meanings it has just fetched', async () => {
    const { fetchTafsir } = await import('../src/lib/tafsir.js');
    const { fetchSura } = await import('../src/lib/translations.js');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ data: { text: 'تفسير' } })));
    expect(await fetchTafsir({ global: 8, surah: 2, numberInSurah: 1 }, 'muyassar')).toBe('تفسير');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ result: [{ aya: '1', translation: 'x', footnotes: '' }] })));
    expect((await fetchSura('italian_rwwad', 112))[1].text).toBe('x');
    const { downloadTranslation } = await import('../src/lib/offline.js');
    await expect(downloadTranslation('italian_rwwad', fetchSura)).rejects.toThrow('not saved');
  });
});
