import { t, currentLang, dateLocale } from './i18n.js';
export function formatGregorian(d) {
  return new Intl.DateTimeFormat(dateLocale(), {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(d);
}

export function formatHijri(h) {
  const month = currentLang() === 'ar' ? h.monthAr : (h.monthEn || h.monthAr);
  return `${h.day} ${month} ${h.year} ${t('هـ')}`;
}
