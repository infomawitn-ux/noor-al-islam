import { PRAYER_ORDER } from '../config.js';
import { cacheGet, cacheSet, cacheGetStale } from './cache.js';

const DAY_MS = 24 * 3600 * 1000;
const clean = (s) => String(s).replace(/\s*\(.*\)\s*$/, '').trim();
const pad = (n) => String(n).padStart(2, '0');

export async function fetchDay(lat, lon, date) {
  const ds = `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
  const key = `day:${lat.toFixed(2)},${lon.toFixed(2)}:${ds}`;
  const fresh = cacheGet(key);
  if (fresh) return fresh;
  try {
    const res = await fetch(`https://api.aladhan.com/v1/timings/${ds}?latitude=${lat}&longitude=${lon}`);
    if (!res.ok) throw new Error('http ' + res.status);
    const { data } = await res.json();
    const times = {};
    for (const p of PRAYER_ORDER) times[p] = clean(data.timings[p]);
    const h = data.date.hijri;
    const out = { times, hijri: { day: Number(h.day), monthAr: h.month.ar, year: Number(h.year) } };
    cacheSet(key, out, 7 * DAY_MS);
    return out;
  } catch (e) {
    const stale = cacheGetStale(key);
    if (stale) return stale;
    throw new Error('لا اتصال ولا بيانات محفوظة');
  }
}

function toDate(base, hhmm, addDays = 0) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  if (!m) return null;
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + addDays, +m[1], +m[2]);
}

export function nextPrayer(timesToday, timesTomorrow, now) {
  for (const [times, add] of [[timesToday, 0], [timesTomorrow, 1]]) {
    for (const name of PRAYER_ORDER) {
      if (name === 'Sunrise') continue;
      const at = toDate(now, times?.[name], add);
      if (at && at > now) return { name, at };
    }
  }
  return null;
}
