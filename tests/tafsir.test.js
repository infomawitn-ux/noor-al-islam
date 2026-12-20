import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TAFSIRS, fetchTafsir } from '../src/lib/tafsir.js';

describe('tafsir', () => {
  beforeEach(() => localStorage.clear());
  it('lists muyassar and jalalayn', () => {
    const ids = TAFSIRS.map((t) => t.id);
    expect(ids).toContain('ar.muyassar');
    expect(ids).toContain('ar.jalalayn');
  });
  it('fetches and caches', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { text: 'تفسير' } }) }));
    expect(await fetchTafsir(1, 'ar.muyassar')).toBe('تفسير');
    expect(fetch.mock.calls[0][0]).toBe('https://api.alquran.cloud/v1/ayah/1/ar.muyassar');
    await fetchTafsir(1, 'ar.muyassar');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('clear error offline with no cache', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));
    await expect(fetchTafsir(2, 'ar.muyassar')).rejects.toThrow('التفسير غير متاح بدون اتصال');
  });
});
