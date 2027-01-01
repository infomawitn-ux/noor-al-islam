import { cacheGet, cacheSet, cacheGetStale } from './cache.js';
import { storeGet, storeSet } from './store.js';
import { currentLang } from './i18n.js';
import { getSettings } from './settings.js';
import { service } from './services.js';

// Published translations of the meanings from QuranEnc.com. Their terms: show the text unchanged,
// name the publisher, the source and the version.
async function cached(key, ttlMs, url, read) {
  const hit = cacheGet(key);
  if (hit) return hit;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('http ' + res.status);
    const value = read(await res.json());
    cacheSet(key, value, ttlMs);
    return value;
  } catch (e) {
    const stale = cacheGetStale(key);
    if (stale) return stale;
    throw e;
  }
}

// published on the site but left out of its list; versions as shown on their pages
const UNLISTED = [
  { key: 'italian_rwwad', lang: 'it', title: 'Traduzione italiana - Rowwad Translation Center', version: '1.0.2', dir: 'ltr' },
  { key: 'russian_rwwad', lang: 'ru', title: 'Русский перевод - Rowwad Translation Center', version: '1.0.1', dir: 'ltr' },
  { key: 'malay_basumayyah', lang: 'ms', title: 'Terjemahan Bahasa Melayu - Abdullah Basumayyah', version: '1.0.2', dir: 'ltr' },
  { key: 'korean_rwwad', lang: 'ko', title: '한국어 번역 - Rowwad Translation Center', version: '1.0.11', dir: 'ltr' },
];
const withUnlisted = (list) => [...list, ...UNLISTED.filter((u) => !list.some((x) => x.lang === u.lang))];

const listed = () => cached('qe:list', 7 * 86400000, `${service('quranenc')}/translations/list`,
  (j) => j.translations.map((x) => ({ key: x.key, lang: x.language_iso_code, title: x.title, version: x.version, dir: x.direction === 'rtl' ? 'rtl' : 'ltr' })));
export const listTranslations = async () => withUnlisted(await listed());

// a surah lives in the large store; after a month it is asked again, and the saved one is kept if that fails
async function stored(key, ttlMs, url, read) {
  const old = await storeGet(key);
  if (old && Date.now() - old.at < ttlMs) return old.v;
  if (old && globalThis.navigator?.onLine === false) return old.v;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('http ' + res.status);
    const v = read(await res.json());
    await storeSet(key, { at: Date.now(), v }).catch(() => {}); // a full phone still shows it
    return v;
  } catch (e) {
    if (old) return old.v;
    throw e;
  }
}

export const fetchSura = (key, sura) => stored(`qe:${key}:${sura}`, 30 * 86400000, `${service('quranenc')}/translation/sura/${key}/${sura}`,
  (j) => Object.fromEntries(j.result.map((a) => [Number(a.aya), { text: a.translation, notes: a.footnotes || '' }])));

// automatic: the language chosen for the app, else the phone's, even one the screens are not translated into
export function chooseTranslation(list, choice) {
  if (choice === 'off') return null;
  if (choice && choice !== 'auto') return list.find((x) => x.key === choice) ?? null;
  const set = getSettings().lang;
  const lang = set && set !== 'auto' ? currentLang() : String(globalThis.navigator?.language || '').slice(0, 2).toLowerCase();
  return lang === 'ar' ? null : list.find((x) => x.lang === lang) ?? null;
}
