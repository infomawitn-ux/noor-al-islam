import { t, currentLang } from './i18n.js';
import { haversineM } from './geo.js';
import { cacheGet, cacheSet, cacheGetStale } from './cache.js';

// Overpass selectors per category. `halal-butcher` matches butchers tagged halal or named halal.
export const CATEGORIES = [
  { id: 'mosque', name: 'المساجد', sel: ['nwr["amenity"="place_of_worship"]["religion"="muslim"]'] },
  { id: 'hospital', name: 'المستشفيات', sel: ['nwr["amenity"="hospital"]', 'nwr["amenity"="clinic"]'] },
  { id: 'pharmacy', name: 'الصيدليات', sel: ['nwr["amenity"="pharmacy"]'] },
  { id: 'police', name: 'الشرطة والنجدة', sel: ['nwr["amenity"="police"]'] },
  { id: 'fire', name: 'الإطفاء والحماية المدنية', sel: ['nwr["amenity"="fire_station"]'] },
  { id: 'townhall', name: 'الإدارات العمومية', sel: ['nwr["amenity"="townhall"]', 'nwr["amenity"="courthouse"]', 'nwr["amenity"="post_office"]', 'nwr["office"="government"]'] },
  { id: 'hotel', name: 'النزل والفنادق', sel: ['nwr["tourism"~"hotel|guest_house|hostel"]'] },
  { id: 'restaurant', name: 'المطاعم', sel: ['nwr["amenity"="restaurant"]'] },
  { id: 'halal-restaurant', name: 'مطاعم حلال', sel: ['nwr["amenity"="restaurant"]["diet:halal"~"yes|only"]', 'nwr["amenity"~"restaurant|fast_food"]["name"~"halal|حلال",i]'] },
  { id: 'park', name: 'الحدائق والمنتزهات', sel: ['nwr["leisure"~"park|garden"]'] },
  { id: 'mall', name: 'المراكز التجارية', sel: ['nwr["shop"="mall"]', 'nwr["shop"="supermarket"]', 'nwr["shop"="department_store"]'] },
  { id: 'halal-butcher', name: 'مجازر ومحلات لحوم حلال', sel: ['nwr["shop"="butcher"]["diet:halal"~"yes|only"]', 'nwr["shop"="butcher"]["name"~"halal|حلال",i]'] },
  { id: 'train', name: 'محطات القطار', sel: ['nwr["railway"="station"]', 'nwr["public_transport"="station"]["train"="yes"]'] },
  { id: 'bus', name: 'محطات الحافلات', sel: ['nwr["amenity"="bus_station"]'] },
];

const SERVERS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

export function buildQuery(catId, lat, lon, radius) {
  const cat = CATEGORIES.find((c) => c.id === catId);
  if (!cat) throw new Error(t('فئة غير معروفة'));
  const body = cat.sel.map((s) => `${s}(around:${radius},${lat},${lon});`).join('');
  return `[out:json][timeout:25];(${body});out center 60;`;
}

export function parsePlaces(elements, lat, lon) {
  return elements
    .map((e) => {
      const pLat = e.lat ?? e.center?.lat;
      const pLon = e.lon ?? e.center?.lon;
      if (pLat == null || pLon == null) return null;
      const tags = e.tags || {};
      return {
        id: `${e.type}/${e.id}`,
        name: tags[`name:${currentLang()}`] || tags['name:ar'] || tags.name || t('بدون اسم'),
        lat: pLat,
        lon: pLon,
        distanceM: haversineM(lat, lon, pLat, pLon),
        website: tags.website || tags['contact:website'] || null,
        phone: tags.phone || tags['contact:phone'] || null,
        hours: tags.opening_hours || null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distanceM - b.distanceM);
}

export async function fetchPlaces(catId, lat, lon, radius = 3000) {
  const q = buildQuery(catId, lat.toFixed(4), lon.toFixed(4), radius);
  const key = `places:${catId}:${lat.toFixed(2)},${lon.toFixed(2)}:${radius}`;
  const hit = cacheGet(key);
  if (hit) return hit;
  for (let pass = 0; pass < 2; pass++) {
    if (pass) await new Promise((r) => setTimeout(r, 1500));
    for (const url of SERVERS) {
      try {
        const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
        if (!res.ok) continue;
        const { elements } = await res.json();
        const out = parsePlaces(elements, lat, lon);
        cacheSet(key, out, 6 * 3600 * 1000);
        return out;
      } catch { /* try next server */ }
    }
  }
  const stale = cacheGetStale(key);
  if (stale) return stale;
  throw new Error(t('تعذر جلب الأماكن. تحقق من الاتصال بالإنترنت.'));
}
