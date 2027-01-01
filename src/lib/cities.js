// The world's towns of 15,000 people and more (GeoNames, CC BY 4.0), carried inside the app so that
// choosing a city and knowing the country work without internet.
// Rows: [name, Arabic names split by | (the first one is shown) or 0, lat, lon, country code, other spellings of big cities],
// the most populous first.
import { currentLang, dateLocale } from './i18n.js';
import { haversineM } from './geo.js';

let loading = null;
export function loadCities() {
  loading ??= Promise.resolve()
    .then(() => fetch('./data/cities.json'))
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('http ' + r.status))))
    .catch(() => { loading = null; return []; });
  return loading;
}
export const forgetCities = () => { loading = null; };

// accents and the Arabic letter forms people type interchangeably do not matter
const plain = (s) => String(s).normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase().replace(/ى/g, "ي").replace(/ة/g, "ه").trim();

export function countryName(code) {
  try { return new Intl.DisplayNames([dateLocale()], { type: 'region' }).of(code) || code; } catch { return code; }
}

export function cityLabel(row, lang = currentLang()) {
  const name = ['ar', 'fa', 'ur'].includes(lang) && row[1] ? row[1].split('|')[0] : row[0];
  return `${name}، ${countryName(row[4])}`;
}

export function searchCities(list, q, limit = 5) {
  const want = plain(q);
  if (want.length < 2) return [];
  const starts = [];
  const holds = [];
  for (const row of list) {
    const names = [plain(row[0]), ...(row[1] ? row[1].split('|').map(plain) : []), ...(row[5] ? row[5].split('|').map(plain) : [])];
    if (names.some((n) => n && n.startsWith(want))) starts.push(row);
    else if (names.some((n) => n.includes(want))) holds.push(row);
    if (starts.length >= limit) break;
  }
  return [...starts, ...holds].slice(0, limit).map((r) => ({ lat: r[2], lon: r[3], label: cityLabel(r) }));
}

export function nearestCity(list, lat, lon, maxKm = 100) {
  let best = null;
  let dist = maxKm * 1000;
  for (const row of list) {
    if (Math.abs(row[2] - lat) > 2) continue;
    const d = haversineM(lat, lon, row[2], row[3]);
    if (d < dist) { best = row; dist = d; }
  }
  return best;
}
