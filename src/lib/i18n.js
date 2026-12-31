import en from '../i18n/en.js';
import fr from '../i18n/fr.js';
import it from '../i18n/it.js';
import es from '../i18n/es.js';
import de from '../i18n/de.js';
import tr from '../i18n/tr.js';
import id from '../i18n/id.js';
import ur from '../i18n/ur.js';

// Arabic is the source language: the Arabic text itself is the key, so a missing
// translation falls back to readable Arabic instead of showing a code.
const DICT = { en, fr, it, es, de, tr, id, ur };
export const LANGS = [['auto', 'تلقائي (لغة الهاتف) · Auto'], ['ar', 'العربية'], ['en', 'English'], ['fr', 'Français'],
  ['it', 'Italiano'], ['es', 'Español'], ['de', 'Deutsch'], ['tr', 'Türkçe'], ['id', 'Bahasa Indonesia'], ['ur', 'اردو']];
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

export const isRtl = () => ['ar', 'ur'].includes(currentLang());
export const dateLocale = () => ({ ar: 'ar-u-nu-latn', ur: 'ur-u-nu-latn' }[currentLang()] ?? currentLang());

export function applyLang() {
  const el = globalThis.document?.documentElement;
  if (!el) return;
  el.lang = currentLang();
  el.dir = isRtl() ? 'rtl' : 'ltr';
  globalThis.document.title = t('مِشكاة');
}
