// Prayer times and Hijri date computed on the phone (adhan library, MIT), used when there is no internet.
// Method numbers are the Aladhan ids the settings screen already uses.
import { Coordinates, PrayerTimes, CalculationMethod, CalculationParameters, HighLatitudeRule, Madhab } from 'adhan';
import { PRAYER_ORDER } from '../config.js';
import { cacheGetStale } from './cache.js';

// id: [Fajr angle, Isha angle, Isha minutes after Maghrib, Maghrib angle, Maghrib minutes, Dhuhr minutes]
// The minute corrections match what Aladhan applies, so switching between online and offline does not move the times.
const ANGLES = {
  0: [16, 14, 0, 4], 1: [18, 18], 2: [15, 15], 3: [18, 17], 4: [18.5, 0, 90], 5: [19.5, 17.5], 7: [17.7, 14, 0, 4.5],
  8: [19.5, 0, 90], 9: [18, 17.5], 10: [18, 0, 90], 11: [20, 18], 12: [12, 12], 14: [16, 15], 17: [20, 18],
  16: [18.2, 18.2, 0, 0, 3, 3], 18: [18, 18], 19: [18, 17], 20: [20, 18], 21: [19, 17, 0, 0, 5, 5], 22: [18, 0, 77, 0, 3, 5], 23: [18, 18, 0, 0, 5],
};

const ZONE_METHOD = {
  'Europe/Paris': 12, 'Africa/Casablanca': 21, 'Africa/Algiers': 19, 'Africa/Tunis': 18, 'Africa/Cairo': 5,
  'Asia/Riyadh': 4, 'Asia/Amman': 23, 'Asia/Kuwait': 9, 'Asia/Qatar': 10, 'Asia/Dubai': 16, 'Asia/Karachi': 1,
  'Europe/Istanbul': 13, 'Europe/Moscow': 14, 'Asia/Singapore': 11, 'Asia/Kuala_Lumpur': 17, 'Asia/Jakarta': 20,
};
const deviceZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };

// 'auto': the method the internet last used near here, else a sensible one for the phone's time zone.
export function autoMethod(lat, lon, zone = deviceZone()) {
  const last = cacheGetStale('autoMethod');
  if (last && Math.abs(last.lat - lat) < 1 && Math.abs(last.lon - lon) < 1) return last.id;
  if (ZONE_METHOD[zone] !== undefined) return ZONE_METHOD[zone];
  return zone.startsWith('America/') ? 2 : 3;
}

function parameters(id) {
  if (id === 13) return CalculationMethod.Turkey();
  if (id === 15) { const m = CalculationMethod.MoonsightingCommittee(); m.methodAdjustments.dhuhr = 0; m.methodAdjustments.maghrib = 0; return m; }
  const [fajr, isha, ishaMin = 0, magAngle = 0, magMin = 0, dhuhrMin = 0] = ANGLES[id] || ANGLES[3];
  const p = new CalculationParameters('Other', fajr, isha, ishaMin, magAngle);
  p.adjustments.maghrib = magMin;
  p.adjustments.dhuhr = dhuhrMin;
  // Isha counted from a delayed Maghrib (Portugal) moves with it
  if (ishaMin) p.adjustments.isha = magMin;
  return p;
}

const HIGH_LAT = { 1: HighLatitudeRule.MiddleOfTheNight, 2: HighLatitudeRule.SeventhOfTheNight, 3: HighLatitudeRule.TwilightAngle };
const pad = (n) => String(n).padStart(2, '0');
const hhmm = (d) => (Number.isFinite(d?.getTime()) ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : '--:--');

export function hijriLocal(date, adj = 0) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + adj, 12);
  const num = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
  const part = (type) => Number(num.find((x) => x.type === type)?.value);
  const name = (lang) => new Intl.DateTimeFormat(`${lang}-u-ca-islamic-umalqura`, { month: 'long' }).format(d);
  return { day: part('day'), monthAr: name('ar'), monthEn: name('en'), year: part('year') };
}

export function computeDay(lat, lon, date, opts = {}) {
  let params;
  if (opts.customAngles) params = new CalculationParameters('Other', Number(opts.fajrAngle) || 18, Number(opts.ishaAngle) || 17);
  else params = parameters(!opts.method || opts.method === 'auto' ? autoMethod(lat, lon) : Number(opts.method));
  params.madhab = opts.school ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HIGH_LAT[opts.highLat] || HighLatitudeRule.TwilightAngle;
  const p = new PrayerTimes(new Coordinates(lat, lon), date, params);
  const all = { Fajr: p.fajr, Sunrise: p.sunrise, Dhuhr: p.dhuhr, Asr: p.asr, Maghrib: p.maghrib, Isha: p.isha };
  const times = {};
  for (const name of PRAYER_ORDER) times[name] = hhmm(all[name]);
  return { times, hijri: hijriLocal(date, Number(opts.hijriAdjust) || 0), tz: null };
}
