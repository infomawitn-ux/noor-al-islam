import { describe, it, expect } from 'vitest';
import { normalize, searchAyahs } from '../src/lib/search.js';
import { mini } from './fixtures/mini-quran.js';

describe('search', () => {
  it('normalize strips tashkeel and unifies alef/yaa/taa marbuta', () => {
    expect(normalize('ٱلرَّحْمَـٰنِ')).toBe('الرحمن');
    expect(normalize('أَحَدٌ إِلَى')).toBe('احد الي');
  });
  it('finds ayahs ignoring diacritics', () => {
    const r = searchAyahs(mini, 'الرحمن');
    expect(r.map((x) => x.global)).toEqual([1, 3]);
    expect(r[0]).toMatchObject({ surah: 1, numberInSurah: 1 });
  });
  it('empty or blank query returns nothing', () => {
    expect(searchAyahs(mini, '')).toEqual([]);
    expect(searchAyahs(mini, '   ')).toEqual([]);
  });
  it('no match returns empty and limit is respected', () => {
    expect(searchAyahs(mini, 'زززز')).toEqual([]);
    expect(searchAyahs(mini, 'ال', 1)).toHaveLength(1);
  });
});
