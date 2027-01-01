import { t, currentLang } from './i18n.js';
import { cacheGetStale, cacheSet } from './cache.js';
import { getSettings } from './settings.js';
import { service } from './services.js';
import { loadCities, nearestCity, searchCities, cityLabel } from './cities.js';

export class LocationUnavailable extends Error {}

const LAST = 'lastLocation';

async function nativePosition() {
  if (!window.Capacitor?.isNativePlatform?.()) return null;
  try {
    const { Geolocation } = await import('@capacitor/geolocation');
    const p = await Geolocation.getCurrentPosition({ timeout: 10000 });
    return { lat: p.coords.latitude, lon: p.coords.longitude };
  } catch { return null; }
}

function webPosition() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => resolve(null),
      { timeout: 10000 },
    );
  });
}

export function saveLocation(loc) {
  cacheSet(LAST, loc, 3650 * 24 * 3600 * 1000);
}

const PLACE = 'placeName';
const near = (a, b) => a && b && Math.abs(a.lat - b.lat) < 0.05 && Math.abs(a.lon - b.lon) < 0.05;

// City and country for a position, asked from OpenStreetMap only when the user taps their location. Returns '' on failure.
export async function placeName(lat, lon, fetchImpl = fetch, lang = currentLang()) {
  // without internet: the nearest town of the built-in list
  const offline = async () => {
    const row = nearestCity(await loadCities(), lat, lon);
    return row ? cityLabel(row, lang) : '';
  };
  try {
    const res = await fetchImpl(`${service('nominatim')}/reverse?format=json&zoom=10&accept-language=${lang}&lat=${lat}&lon=${lon}`);
    if (!res.ok) return offline();
    const a = (await res.json()).address || {};
    const city = a.city || a.town || a.village || a.municipality || a.county || a.state || '';
    return [city, a.country].filter(Boolean).join('\u060C ');
  } catch { return offline(); }
}

export function rememberPlace(loc, name) {
  if (name) cacheSet(PLACE, { lat: loc.lat, lon: loc.lon, name }, 3650 * 24 * 3600 * 1000);
}

export async function getLocation(strict = false) {
  if (!strict && getSettings().locationMode === 'manual') {
    const chosen = cacheGetStale(LAST);
    if (chosen) return chosen;
  }
  const pos = (await nativePosition()) || (await webPosition());
  if (pos) {
    const known = cacheGetStale(PLACE);
    const loc = { ...pos, label: near(known, pos) ? known.name : t('موقعي الحالي') };
    saveLocation(loc);
    return loc;
  }
  if (strict) throw new LocationUnavailable(t('تعذر تحديد الموقع'));
  const last = cacheGetStale(LAST);
  if (last) return last;
  throw new LocationUnavailable(t('تعذر تحديد الموقع'));
}

// the online search knows every village; the built-in list answers when it cannot
export async function searchCity(q) {
  try {
    const res = await fetch(`${service('nominatim')}/search?format=json&limit=5&accept-language=${currentLang()}&q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const rows = await res.json();
      if (rows.length) return rows.map((r) => ({ lat: +r.lat, lon: +r.lon, label: r.display_name }));
    }
  } catch { /* no internet */ }
  return searchCities(await loadCities(), q);
}
