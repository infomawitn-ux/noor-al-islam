import { describe, it, expect } from 'vitest';
import { surahAyahs, pageAyahs, locate } from '../src/lib/quran.js';
import { mini } from './fixtures/mini-quran.js';

describe('quran data', () => {
  it('surahAyahs returns global numbers and numberInSurah', () => {
    const a = surahAyahs(mini, 2);
    expect(a.map((x) => [x.global, x.numberInSurah])).toEqual([[4, 1], [5, 2]]);
    expect(a[0].text).toBe('الٓمٓ');
  });
  it('pageAyahs groups by page across surahs', () => {
    expect(pageAyahs(mini, 1).map((x) => x.global)).toEqual([1, 2, 3]);
    expect(pageAyahs(mini, 3).map((x) => [x.surah, x.numberInSurah])).toEqual([[2, 2]]);
  });
  it('locate maps global to surah and ayah', () => {
    expect(locate(mini, 5)).toEqual({ surah: 2, numberInSurah: 2 });
    expect(locate(mini, 1)).toEqual({ surah: 1, numberInSurah: 1 });
  });
  it('unknown page is empty', () => expect(pageAyahs(mini, 99)).toEqual([]));
});
