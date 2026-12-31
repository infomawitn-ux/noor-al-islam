import en from '../i18n/en.js';
import fr from '../i18n/fr.js';
import it from '../i18n/it.js';
import es from '../i18n/es.js';
import de from '../i18n/de.js';
import tr from '../i18n/tr.js';
import id from '../i18n/id.js';
import ur from '../i18n/ur.js';
import ru from '../i18n/ru.js';
import pt from '../i18n/pt.js';
import bn from '../i18n/bn.js';
import fa from '../i18n/fa.js';
import ms from '../i18n/ms.js';
import zh from '../i18n/zh.js';
import sw from '../i18n/sw.js';
import ha from '../i18n/ha.js';

// Arabic is the source language: the Arabic text itself is the key, so a missing
// translation falls back to readable Arabic instead of showing a code.
const DICT = { en, fr, it, es, de, tr, id, ur, ru, pt, bn, fa, ms, zh, sw, ha };
export const LANGS = [['auto', 'تلقائي (لغة الهاتف) · Auto'], ['ar', 'العربية'], ['en', 'English'], ['fr', 'Français'],
  ['it', 'Italiano'], ['es', 'Español'], ['de', 'Deutsch'], ['tr', 'Türkçe'], ['id', 'Bahasa Indonesia'], ['ur', 'اردو'],
  ['ru', 'Русский'], ['pt', 'Português'], ['bn', 'বাংলা'], ['fa', 'فارسی'], ['ms', 'Bahasa Melayu'], ['zh', '中文'], ['sw', 'Kiswahili'], ['ha', 'Hausa']];
const SUPPORTED = ['ar', ...Object.keys(DICT)];

function saved() {
  try { return JSON.parse(localStorage.getItem('rf:settings') || '{}').lang || 'auto'; } catch { return 'auto'; }
}

export function currentLang() {
  const s = saved();
  if (SUPPORTED.includes(s)) return s;
  const nav = String(globalThis.navigator?.language || 'ar').slice(0, 2).toLowerCase();
  return SUPPORTED.includes(nav) ? nav : 'en';
}

export function t(key, params) {
  const lang = currentLang();
  let s = (lang !== 'ar' && DICT[lang]?.[key]) || key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export const isRtl = () => ['ar', 'ur', 'fa'].includes(currentLang());
export const dateLocale = () => {
  const lang = currentLang();
  // a phone without this language's dates would fall back to its own language, so ask for English
  if (!Intl.DateTimeFormat.supportedLocalesOf(lang).length) return 'en';
  return { ar: 'ar-u-nu-latn', ur: 'ur-u-nu-latn', fa: 'fa-u-nu-latn-ca-gregory', bn: 'bn-u-nu-latn' }[lang] ?? lang;
};

export function applyLang() {
  const el = globalThis.document?.documentElement;
  if (!el) return;
  el.lang = currentLang();
  el.dir = isRtl() ? 'rtl' : 'ltr';
  globalThis.document.title = t('مِشكاة');
}
