import { t, currentLang } from './i18n.js';
const KEY = 'rf:settings';

export const METHODS = [
  { id: 'auto', name: 'تلقائي (حسب موقعك)' },
  { id: 3, name: 'رابطة العالم الإسلامي' },
  { id: 5, name: 'الهيئة المصرية العامة للمساحة' },
  { id: 4, name: 'أم القرى (مكة المكرمة)' },
  { id: 1, name: 'جامعة العلوم الإسلامية بكراتشي' },
  { id: 2, name: 'أمريكا الشمالية (ISNA)' },
  { id: 21, name: 'المغرب (وزارة الأوقاف)' },
  { id: 19, name: 'الجزائر' },
  { id: 18, name: 'تونس' },
  { id: 23, name: 'الأردن' },
  { id: 8, name: 'الخليج' },
  { id: 9, name: 'الكويت' },
  { id: 10, name: 'قطر' },
  { id: 16, name: 'دبي' },
  { id: 13, name: 'تركيا (ديانت)' },
  { id: 12, name: 'فرنسا (اتحاد المنظمات الإسلامية)' },
  { id: 22, name: 'لشبونة (البرتغال)' },
  { id: 14, name: 'روسيا' },
  { id: 11, name: 'سنغافورة' },
  { id: 17, name: 'ماليزيا (جاكيم)' },
  { id: 20, name: 'إندونيسيا (كيمنغ)' },
  { id: 15, name: 'لجنة رؤية الهلال (Moonsighting)' },
  { id: 7, name: 'جامعة طهران' },
  { id: 0, name: 'الجعفري (قم)' },
];

export const DEFAULTS = {
  method: 'auto',
  school: 0,
  adhan: { Fajr: true, Dhuhr: true, Asr: true, Maghrib: true, Isha: true },
  locationMode: 'gps',
  hijriAdjust: 0,
  timeFormat: '24',
  tempUnit: 'C',
  distUnit: 'km',
  ayahSize: 1.4,
  lang: 'auto',
};

function read() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}

export function getSettings() {
  const s = read();
  return { ...DEFAULTS, ...s, adhan: { ...DEFAULTS.adhan, ...(s.adhan || {}) } };
}

export function setSetting(key, value) {
  const s = read();
  s[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
  return getSettings();
}

export function setAdhan(prayer, enabled) {
  const cur = getSettings().adhan;
  return setSetting('adhan', { ...cur, [prayer]: !!enabled });
}

export function formatTime(hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  if (!m || getSettings().timeFormat !== '12') return hhmm;
  const h = +m[1];
  const suffix = currentLang() === 'ar' ? (h >= 12 ? 'م' : 'ص') : t(h >= 12 ? 'مساءً' : 'صباحاً');
  return `${h % 12 || 12}:${m[2]} ${suffix}`;
}

export function formatTemp(c) {
  if (getSettings().tempUnit === 'F') return `${Math.round(c * 9 / 5 + 32)}${t('°ف')}`;
  return `${c}°`;
}

export const appVersion = () => (typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '');
