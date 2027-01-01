import { currentLang } from './i18n.js';
import data from '../data/emergency.json';
import { cacheGet, cacheSet, cacheGetStale } from './cache.js';
import { service } from './services.js';
import { loadCities, nearestCity, countryName } from './cities.js';

export function emergencyFor(code) {
  const c = data[String(code || '').toUpperCase()];
  if (!c) return { police: '112', ambulance: '112', fire: '112', fallback: true };
  return {
    police: c.police || c.ambulance || '112',
    ambulance: c.ambulance || c.police || '112',
    fire: c.fire || c.police || '112',
    fallback: false,
  };
}

export async function countryFromLocation(lat, lon) {
  const key = `country:${currentLang()}:${lat.toFixed(1)},${lon.toFixed(1)}`;
  const hit = cacheGet(key) ?? cacheGetStale(key);
  if (hit) return hit;
  try {
    const res = await fetch(`${service('nominatim')}/reverse?format=json&zoom=3&accept-language=${currentLang()}&lat=${lat}&lon=${lon}`);
    if (!res.ok) throw new Error('http');
    const { address } = await res.json();
    if (!address?.country_code) return null;
    const out = { code: address.country_code.toUpperCase(), name: address.country };
    cacheSet(key, out, 3650 * 86400000);
    return out;
  } catch {
    // without internet: the country of the nearest town; not saved, the online answer is better
    const row = nearestCity(await loadCities(), lat, lon, 200);
    return row ? { code: row[4], name: countryName(row[4]) } : null;
  }
}
