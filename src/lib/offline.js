// "Download once, then works without internet": whole tafsirs, a translation of the meanings,
// and the recitation one surah at a time.
import { service } from './services.js';
import { storeGet, storeSet, storeKeys, storeDelete } from './store.js';
import { TAFSIRS, cleanTafsir, askBook } from './tafsir.js';
import { ayahAudioUrl } from './audio.js';

export const SIZE_MB = { muyassar: 3, shafii: 3, hanafi: 8, hanbali: 13, maliki: 64, translation: 5 };
const SURAHS = Array.from({ length: 114 }, (_, i) => i + 1);

async function json(url) {
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('http ' + res.status);
  return res.json();
}

// a few at a time, stopping at the first failure; what is already saved is not asked again
async function each(items, work, onProgress) {
  let next = 0;
  let done = 0;
  let failed = null;
  const worker = async () => {
    while (next < items.length && !failed) {
      const item = items[next++];
      try { await work(item); } catch (e) { failed = e; return; }
      onProgress?.(Math.round((++done / items.length) * 100));
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  if (failed) throw failed;
}

const keepSpace = () => globalThis.navigator?.storage?.persist?.().catch(() => {});

export async function downloadTafsir(id, onProgress) {
  const x = TAFSIRS.find((b) => b.id === id);
  keepSpace();
  if (x.edition) {
    const book = await json(`${service('alquran')}/quran/${x.edition}`);
    if (book?.data?.surahs?.length !== 114) throw new Error('incomplete');
    await each(book.data.surahs, (s) => storeSet(`tafsir:${id}:${s.number}`, Object.fromEntries(s.ayahs.map((a) => [a.numberInSurah, a.text]))), onProgress);
  } else {
    await each(SURAHS, async (n) => {
      if (await storeGet(`tafsir:${id}:${n}`)) return;
      const rows = await askBook(`${x.slug}/${n}.json`);
      const list = Array.isArray(rows) ? rows : rows?.ayahs;
      await storeSet(`tafsir:${id}:${n}`, Object.fromEntries((list || []).map((a) => [a.ayah, cleanTafsir(a.text)])));
    }, onProgress);
  }
  await storeSet(`pack:tafsir:${id}`, true);
}

export async function downloadTranslation(key, fetchSura, onProgress) {
  keepSpace();
  // reading goes on when saving fails, so a download checks that each surah really was saved
  await each(SURAHS, async (n) => {
    await fetchSura(key, n);
    if (!(await storeGet(`qe:${key}:${n}`))) throw new Error('not saved');
  }, onProgress);
  await storeSet(`pack:qe:${key}`, true);
}

export const hasTafsir = (id) => storeGet(`pack:tafsir:${id}`).then(Boolean);
export const hasTranslation = (key) => storeGet(`pack:qe:${key}`).then(Boolean);
export async function removeTafsir(id) { await storeDelete(`pack:tafsir:${id}`); await storeDelete(`tafsir:${id}:`); }
export async function removeTranslation(key) { await storeDelete(`pack:qe:${key}`); await storeDelete(`qe:${key}:`); }

// The sound source does not let a web page save its files, so the app asks Android to fetch them.
export async function fetchSound(url) {
  const { Capacitor, CapacitorHttp } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('http ' + res.status);
    return res.blob();
  }
  const res = await CapacitorHttp.get({ url, responseType: 'blob' });
  if (res.status !== 200 || !res.data) throw new Error('http ' + res.status);
  return new Blob([Uint8Array.from(atob(res.data), (c) => c.charCodeAt(0))], { type: 'audio/mpeg' });
}

export async function downloadAudio(reciter, surah, ayahs, onProgress, get = fetchSound) {
  keepSpace();
  await each(ayahs, async (g) => {
    if (await storeGet(`audio:${reciter}:${g}`)) return;
    await storeSet(`audio:${reciter}:${g}`, await get(ayahAudioUrl(reciter, g)));
  }, onProgress);
  await storeSet(`pack:audio:${reciter}:${surah}`, true);
}

export const hasAudio = (reciter, surah) => storeGet(`pack:audio:${reciter}:${surah}`).then(Boolean);
export const countAudio = () => storeKeys('pack:audio:').then((k) => k.length);
export async function removeAllAudio() { await storeDelete('pack:audio:'); await storeDelete('audio:'); }
export const savedSound = (reciter, global) => storeGet(`audio:${reciter}:${global}`);
export const savedSounds = () => storeKeys('audio:').then((k) => new Set(k));
