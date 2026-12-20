import { locate } from './quran.js';

export function normalize(s) {
  return String(s)
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchAyahs(q, query, limit = 50) {
  const needle = normalize(query || '');
  if (!needle) return [];
  const out = [];
  for (let i = 0; i < q.ayahs.length && out.length < limit; i++) {
    const text = q.ayahs[i][0];
    if (normalize(text).includes(needle)) {
      const { surah, numberInSurah } = locate(q, i + 1);
      out.push({ global: i + 1, surah, numberInSurah, text, page: q.ayahs[i][1] });
    }
  }
  return out;
}
