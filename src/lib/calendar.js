import { currentLang, dateLocale } from './i18n.js';

const DAY = 86400000;
const noon = (d, plus = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus, 12);
const HIJRI_CAL = '-u-ca-islamic-umalqura-nu-latn';
const loc = () => dateLocale().split('-')[0];

// Hijri date of a Gregorian day (offline, Umm al-Qura), with the user's day correction.
export function hijriOf(date, adj = 0) {
  const parts = new Intl.DateTimeFormat('en' + HIJRI_CAL, { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(noon(date, adj));
  const get = (t) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get('year'), m: get('month'), d: get('day') };
}

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export { sameDay };

export function hijriMonthName(date, adj = 0) {
  return new Intl.DateTimeFormat(loc() + HIJRI_CAL, { month: 'long' }).format(noon(date, adj));
}
export function gregMonthName(y, m) {
  return new Intl.DateTimeFormat(dateLocale(), { month: 'long' }).format(new Date(y, m, 1, 12));
}

// First day (as a local Date) of the Hijri month that contains `date`.
export function hijriMonthStart(date, adj = 0) {
  let cur = noon(date);
  for (let i = 0; i < 31 && hijriOf(cur, adj).d !== 1; i++) cur = new Date(cur.getTime() - DAY);
  return noon(cur);
}

// Move a Hijri month anchor by `delta` months.
export function shiftHijri(anchor, adj, delta) {
  let cur = noon(anchor);
  for (let k = 0; k < Math.abs(delta); k++) {
    if (delta > 0) {
      cur = noon(cur, 27);
      for (let i = 0; i < 6 && hijriOf(cur, adj).d !== 1; i++) cur = noon(cur, 1);
    } else {
      cur = hijriMonthStart(noon(cur, -1), adj);
    }
  }
  return cur;
}

// Month grid. kind 'greg': {y, m(0-11)}; kind 'hijri': {anchor, adj}.
export function monthModel(kind, ref, weekStart = 6) {
  let first; let days = []; let title;
  if (kind === 'greg') {
    first = new Date(ref.y, ref.m, 1, 12);
    const n = new Date(ref.y, ref.m + 1, 0).getDate();
    for (let i = 1; i <= n; i++) days.push({ n: i, date: new Date(ref.y, ref.m, i, 12) });
    title = { month: gregMonthName(ref.y, ref.m), year: ref.y };
  } else {
    first = noon(ref.anchor);
    const h0 = hijriOf(first, ref.adj);
    for (let i = 0; i < 30; i++) {
      const date = noon(first, i);
      const h = hijriOf(date, ref.adj);
      if (h.m !== h0.m) break;
      days.push({ n: h.d, date });
    }
    title = { month: hijriMonthName(first, ref.adj), year: h0.y };
  }
  return { title, days, lead: (first.getDay() - weekStart + 7) % 7 };
}

export function weekdayNames(weekStart = 6) {
  const f = new Intl.DateTimeFormat(dateLocale(), { weekday: 'short' });
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(2026, 0, 4 + ((weekStart + i) % 7), 12))); // 2026-01-04 is a Sunday
}
export const defaultWeekStart = () => (currentLang() === 'ar' ? 6 : ['fr', 'it', 'es', 'de', 'tr', 'ru', 'zh', 'ms'].includes(currentLang()) ? 1 : currentLang() === 'fa' ? 6 : 0);
