import { t } from './i18n.js';
import { PRAYER_ORDER } from '../config.js';
import { cacheGet, cacheSet, cacheGetStale } from './cache.js';
import { getSettings } from './settings.js';
import { computeDay } from './offline-times.js';
import { service } from './services.js';

const DAY_MS = 24 * 3600 * 1000;
const clean = (s) => String(s).replace(/\s*\(.*\)\s*$/, '').trim();
const pad = (n) => String(n).padStart(2, '0');
const dstr = (d) => `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;

async function hijriShifted(date, adj) {
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate() + adj);
  const res = await fetch(`${service('aladhan')}/gToH/${dstr(shifted)}`);
  if (!res.ok) throw new Error('http ' + res.status);
  const h = (await res.json()).data.hijri;
  return { day: Number(h.day), monthAr: h.month.ar, monthEn: h.month.en, year: Number(h.year) };
}

async function fetchRaw(lat, lon, date, opts) {
  const method = opts.method ?? 'auto';
  const hl = opts.highLat ?? 'auto';
  const school = opts.school ? 1 : 0;
  const adj = Number(opts.hijriAdjust) || 0;
  const angles = opts.customAngles ? `${Number(opts.fajrAngle) || 18},${Number(opts.ishaAngle) || 17}` : '';
  const key = `day4:${lat.toFixed(2)},${lon.toFixed(2)}:${dstr(date)}:${method}:${school}:${adj}:${hl}:${angles}`;
  const fresh = cacheGet(key);
  if (fresh) return fresh;
  try {
    let url = `${service('aladhan')}/timings/${dstr(date)}?latitude=${lat}&longitude=${lon}&school=${school}`;
    if (angles) url += `&method=99&methodSettings=${angles.split(',')[0]},null,${angles.split(',')[1]}`;
    else if (method !== 'auto') url += `&method=${method}`;
    if (hl !== 'auto') url += `&latitudeAdjustmentMethod=${hl}`;
    // a weak connection must not leave the screen empty: give up after 8 s and compute on the phone
    let res = await fetch(url, { signal: AbortSignal.timeout?.(8000) });
    if (!res.ok) throw new Error('http ' + res.status);
    let { data } = await res.json();
    // 'auto' lets Aladhan choose; outside France it picks the French UOIF method (12 degrees), which puts Fajr/Isha
    // about 35 minutes off elsewhere in Europe. Use the Muslim World League (18 / 17 degrees) there instead.
    let fallbackFailed = false;
    if (!angles && method === 'auto' && data.meta?.method?.id === 12 && data.meta?.timezone && data.meta.timezone !== 'Europe/Paris') {
      fallbackFailed = true;
      for (let i = 0; i < 3 && fallbackFailed; i++) {
        try {
          const r2 = await fetch(url + '&method=3');
          if (r2.ok) { data = (await r2.json()).data; fallbackFailed = false; }
        } catch { /* try again */ }
        if (fallbackFailed) await new Promise((r) => setTimeout(r, 400 * (i + 1)));
      }
    }
    // remembered so the same method can be used later without internet
    if (!angles && method === 'auto' && !fallbackFailed && data.meta?.method?.id != null) cacheSet('autoMethod', { id: data.meta.method.id, lat, lon }, 3650 * DAY_MS);
    const times = {};
    for (const p of PRAYER_ORDER) times[p] = clean(data.timings[p]);
    const h = data.date.hijri;
    let hijri = { day: Number(h.day), monthAr: h.month.ar, monthEn: h.month.en, year: Number(h.year) };
    if (adj) hijri = await hijriShifted(date, adj).catch(() => hijri);
    const out = { times, hijri, tz: data.meta?.timezone || null, method: data.meta?.method?.name || '' };
    // a result that missed the correction is kept only briefly so the next load tries again
    cacheSet(key, out, fallbackFailed ? 5 * 60 * 1000 : 7 * DAY_MS);
    return out;
  } catch (e) {
    const stale = cacheGetStale(key);
    if (stale) return stale;
    try {
      return { ...computeDay(lat, lon, date, opts), method: t('حساب داخل الهاتف (بدون إنترنت)'), offline: true };
    } catch {
      throw new Error(t('لا اتصال ولا بيانات محفوظة'));
    }
  }
}

// Imsak, middle of the night and last third, worked out from Maghrib and the next Fajr.
export function nightTimes(times, tomorrowTimes, imsakMinutes = 10) {
  const mins = (s) => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const fmt = (n) => { const v = ((Math.round(n) % 1440) + 1440) % 1440; return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`; };
  const fajr = mins(times?.Fajr); const mag = mins(times?.Maghrib); const nextFajr = mins(tomorrowTimes?.Fajr);
  const out = { Imsak: fajr == null ? null : fmt(fajr - imsakMinutes), Midnight: null, LastThird: null };
  if (mag != null && nextFajr != null) {
    const night = (nextFajr + 1440 - mag) % 1440;
    out.Midnight = fmt(mag + night / 2);
    out.LastThird = fmt(mag + (night * 2) / 3);
  }
  return out;
}

// Per-prayer minute corrections (e.g. to match the local mosque), applied after the cache.
export function applyOffsets(times, offsets) {
  if (!offsets) return times;
  const out = { ...times };
  for (const [p, off] of Object.entries(offsets)) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(out[p] || '');
    const d = Number(off);
    if (!m || !d) continue;
    const total = (((+m[1] * 60 + +m[2] + d) % 1440) + 1440) % 1440;
    out[p] = `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
  }
  return out;
}

// Times the user fixes by hand (their own mosque) replace the calculated ones; a Jumu'ah time replaces Friday's Dhuhr.
export function applyFixed(times, fixed, jumuah, date) {
  const ok = (v) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(v || '');
  const out = { ...times };
  for (const [p, v] of Object.entries(fixed || {})) if (ok(v)) out[p] = v.padStart(5, '0');
  if (date.getDay() === 5 && ok(jumuah)) out.Dhuhr = jumuah.padStart(5, '0');
  return out;
}

// A day worked out on the phone alone, with the user's own corrections: used to fill the year ahead.
export function localDay(lat, lon, date, opts = getSettings()) {
  const r = computeDay(lat, lon, date, opts);
  const times = opts.offsets ? applyOffsets(r.times, opts.offsets) : r.times;
  return { ...r, times: applyFixed(times, opts.fixedTimes, opts.jumuahTime, date) };
}

export async function fetchDay(lat, lon, date, opts = getSettings()) {
  const r = await fetchRaw(lat, lon, date, opts);
  let times = opts.offsets ? applyOffsets(r.times, opts.offsets) : r.times;
  times = applyFixed(times, opts.fixedTimes, opts.jumuahTime, date);
  return { ...r, times };
}

function tzParts(ms, tz) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const o = {};
  for (const p of f.formatToParts(new Date(ms))) o[p.type] = Number(p.value);
  return o;
}

const tzOffsetMs = (ms, tz) => {
  const p = tzParts(ms, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
};

// Wall-clock hh:mm on day (y,m,d)+add in time zone tz -> absolute Date.
export function zonedDate(y, m, d, add, hh, mm, tz) {
  const guess = Date.UTC(y, m - 1, d + add, hh, mm);
  const first = guess - tzOffsetMs(guess, tz);
  return new Date(guess - tzOffsetMs(first, tz));
}

export function nextPrayer(timesToday, timesTomorrow, now, tz = null) {
  let y; let m; let d;
  if (tz) { const p = tzParts(now.getTime(), tz); ({ year: y, month: m, day: d } = p); }
  for (const [times, add] of [[timesToday, 0], [timesTomorrow, 1]]) {
    for (const name of PRAYER_ORDER) {
      if (name === 'Sunrise') continue;
      const hm = /^(\d{1,2}):(\d{2})$/.exec(times?.[name] || '');
      if (!hm) continue;
      const at = tz
        ? zonedDate(y, m, d, add, +hm[1], +hm[2], tz)
        : new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, +hm[1], +hm[2]);
      if (at > now) return { name, at };
    }
  }
  return null;
}
