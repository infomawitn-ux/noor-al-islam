import { t } from './i18n.js';
import { storeGet, storeSet } from './store.js';
import { service } from './services.js';

// One classical tafsir by a scholar of each of the four schools, shown one at a time, and a short one.
// edition: AlQuran.cloud, by running ayah number. slug: a file per surah and ayah.
export const TAFSIRS = [
  { id: 'hanafi', school: 'حنفي', name: 'تفسير النسفي (مؤلفه حنفي)', slug: 'tafsir-al-nasafi' },
  { id: 'maliki', school: 'مالكي', name: 'تفسير القرطبي (مؤلفه مالكي)', slug: 'ar-tafseer-al-qurtubi' },
  { id: 'shafii', school: 'شافعي', name: 'تفسير الجلالين (مؤلفاه شافعيان)', edition: 'ar.jalalayn' },
  { id: 'hanbali', school: 'حنبلي', name: 'زاد المسير لابن الجوزي (مؤلفه حنبلي)', slug: 'tafsir-ibn-al-jawzi' },
  { id: 'muyassar', school: 'الميسر', name: 'التفسير الميسر', edition: 'ar.muyassar' },
];
export const tafsirById = (id) => TAFSIRS.find((x) => x.id === id) ?? TAFSIRS.at(-1);

const BACK = 5; // some books explain a few ayahs together under the first of them

async function ask(url) {
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('http ' + res.status);
  return res.json();
}

// a file of a school's book; the backup is asked when the first server fails or refuses
export async function askBook(path) {
  try { return await ask(`${service('tafsir')}/${path}`); } catch { return ask(`${service('tafsirBackup')}/${path}`); }
}

// printed page numbers are left in some of the digital copies
export const cleanTafsir = (s) => String(s || "").replace(/\(p-[\d\u0660-\u0669]+\)/g, "").trim();

const under = (ayah, n, text) => (n === ayah.numberInSurah ? text : `${t('لا يوجد نص مستقل لهذه الآية. هذا ما ورد عند الآية {n}:', { n })}\n\n${text}`);

// from the downloaded book, when it is on the phone
async function saved(ayah, x) {
  if (!(await storeGet(`pack:tafsir:${x.id}`))) return null;
  const sura = (await storeGet(`tafsir:${x.id}:${ayah.surah}`)) || {};
  for (let n = ayah.numberInSurah; n >= Math.max(1, ayah.numberInSurah - BACK); n--) if (sura[n]) return under(ayah, n, sura[n]);
  return t('لا يوجد في هذا الكتاب نص لهذه الآية.');
}

async function load(ayah, x) {
  if (x.edition) return (await ask(`${service('alquran')}/ayah/${ayah.global}/${x.edition}`))?.data.text;
  for (let n = ayah.numberInSurah; n >= Math.max(1, ayah.numberInSurah - BACK); n--) {
    const text = cleanTafsir((await askBook(`${x.slug}/${ayah.surah}/${n}.json`))?.text);
    if (!text) continue;
    return under(ayah, n, text);
  }
  return t('لا يوجد في هذا الكتاب نص لهذه الآية.');
}

export async function fetchTafsir(ayah, id) {
  const x = tafsirById(id);
  const key = `tafsir1:${x.id}:${ayah.global}`;
  const hit = (await saved(ayah, x)) ?? (await storeGet(key));
  if (hit) return hit;
  try {
    const text = await load(ayah, x);
    if (!text) throw new Error('no text');
    await storeSet(key, text).catch(() => {}); // a full phone still shows it
    return text;
  } catch {
    throw new Error(t('التفسير غير متاح بدون اتصال'));
  }
}
