import { t, currentLang } from './i18n.js';
import { cacheGetStale, cacheSet } from './cache.js';
import { getSettings } from './settings.js';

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

export async function getLocation(strict = false) {
  if (!strict && getSettings().locationMode === 'manual') {
    const chosen = cacheGetStale(LAST);
    if (chosen) return chosen;
  }
  const pos = (await nativePosition()) || (await webPosition());
  if (pos) {
    const loc = { ...pos, label: t('موقعي الحالي') };
    saveLocation(loc);
    return loc;
  }
  if (strict) throw new LocationUnavailable(t('تعذر تحديد الموقع'));
  const last = cacheGetStale(LAST);
  if (last) return last;
  throw new LocationUnavailable(t('تعذر تحديد الموقع'));
}

export async function searchCity(q) {
  const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=${currentLang()}&q=${encodeURIComponent(q)}`);
  if (!res.ok) return [];
  const rows = await res.json();
  return rows.map((r) => ({ lat: +r.lat, lon: +r.lon, label: r.display_name }));
}
