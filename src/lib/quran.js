import { t } from './i18n.js';
let cached;

export function loadQuran(fetchImpl = fetch) {
  if (!cached) {
    cached = fetchImpl('./data/quran.json').then((r) => {
      if (!r.ok) throw new Error(t('تعذر تحميل نص القرآن'));
      return r.json();
    }).catch((e) => { cached = undefined; throw e; });
  }
  return cached;
}

function toAyah(q, surah, i) {
  const [text, page, juz] = q.ayahs[i];
  return { global: i + 1, surah: surah.n, numberInSurah: i - surah.start + 1, text, page, juz };
}

export function surahAyahs(q, n) {
  const s = q.surahs[n - 1];
  if (!s) return [];
  return Array.from({ length: s.count }, (_, k) => toAyah(q, s, s.start + k));
}

export function ayahByGlobal(q, global) {
  if (!(global >= 1 && global <= q.ayahs.length)) return null;
  const loc = locate(q, global);
  return loc ? toAyah(q, q.surahs[loc.surah - 1], global - 1) : null;
}

export function locate(q, global) {
  for (let k = q.surahs.length - 1; k >= 0; k--) {
    const s = q.surahs[k];
    if (global - 1 >= s.start) return { surah: s.n, numberInSurah: global - s.start };
  }
  return null;
}

export function pageAyahs(q, page) {
  const out = [];
  q.ayahs.forEach(([, p], i) => {
    if (p === page) {
      const { surah } = locate(q, i + 1);
      out.push(toAyah(q, q.surahs[surah - 1], i));
    }
  });
  return out;
}
