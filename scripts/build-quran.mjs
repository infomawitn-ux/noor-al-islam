// Builds public/data/quran.json from the AlQuran.cloud Uthmani edition (Tanzil text, CC BY 3.0).
import { writeFileSync } from 'node:fs';

const res = await fetch('https://api.alquran.cloud/v1/quran/quran-uthmani');
const { data } = await res.json();
const clean = (t) => t.replace(/^\uFEFF/, '');
const BISM = clean(data.surahs[0].ayahs[0].text);
const surahs = [];
const ayahs = [];
for (const s of data.surahs) {
  surahs.push({ n: s.number, name: s.name, en: s.englishName, count: s.ayahs.length, type: s.revelationType, start: ayahs.length });
  for (const a of s.ayahs) {
    if (a.number !== ayahs.length + 1) throw new Error('unexpected ayah numbering at ' + a.number);
    let text = clean(a.text);
    if (s.number !== 1 && a.numberInSurah === 1 && text.startsWith(BISM)) text = text.slice(BISM.length).trim();
    ayahs.push([text, a.page, a.juz]);
  }
}
if (ayahs.length !== 6236) throw new Error('expected 6236 ayahs, got ' + ayahs.length);
writeFileSync('public/data/quran.json', JSON.stringify({ surahs, ayahs }));
console.log('ok', surahs.length, ayahs.length);
