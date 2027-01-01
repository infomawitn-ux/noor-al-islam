// The outside servers the app asks for data. A small public file on the app's page may replace any of
// them, so a server that stops can be swapped for a matching one without an app update.
export const SERVICES_URL = 'https://infomawitn-ux.github.io/noor-al-islam/services.json';

export const DEFAULTS = {
  aladhan: 'https://api.aladhan.com/v1',
  alquran: 'https://api.alquran.cloud/v1',
  quranenc: 'https://quranenc.com/api/v1',
  audio: 'https://cdn.islamic.network/quran/audio',
  // a fixed version of the source, so a text never changes under the reader
  tafsir: 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@3dc9adbd08e899343a55ae1883fb32dc6fa2e480/tafsir',
  // the same files of the same version, for the ones the first server refuses
  tafsirBackup: 'https://raw.githubusercontent.com/spa5k/tafsir_api/3dc9adbd08e899343a55ae1883fb32dc6fa2e480/tafsir',
  nominatim: 'https://nominatim.openstreetmap.org',
  overpass: [
    'https://overpass.openstreetmap.fr/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ],
  weather: 'https://api.open-meteo.com/v1/forecast',
  marine: 'https://marine-api.open-meteo.com/v1/marine',
  rain: 'https://api.rainviewer.com/public/weather-maps.json',
  tiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  seamarks: 'https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png',
  satellite: 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/{date}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
  products: 'https://world.openfoodfacts.org/api/v2/product',
};

const NEEDS = { tiles: ['{z}', '{x}', '{y}'], seamarks: ['{z}', '{x}', '{y}'], satellite: ['{date}', '{z}', '{x}', '{y}'] };
const secure = (v, parts = []) => typeof v === 'string' && v.startsWith('https://') && parts.every((p) => v.includes(p));

export function resolveServices(override) {
  const out = { ...DEFAULTS };
  for (const [name, fallback] of Object.entries(DEFAULTS)) {
    const v = override?.[name];
    if (Array.isArray(fallback)) { if (Array.isArray(v) && v.length && v.every((x) => secure(x))) out[name] = v; }
    else if (secure(v, NEEDS[name])) out[name] = v;
  }
  return out;
}

export function service(name) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem('services')); } catch { /* built-in addresses */ }
  return resolveServices(saved)[name];
}

export async function refreshServices(fetchImpl = fetch, now = Date.now()) {
  try {
    if (now - Number(localStorage.getItem('servicesAt') || 0) < 6 * 3600e3) return;
    const res = await fetchImpl(SERVICES_URL, { cache: 'no-store' });
    if (!res.ok) return;
    localStorage.setItem('services', JSON.stringify(await res.json()));
    localStorage.setItem('servicesAt', String(now));
  } catch { /* offline: keep what we have */ }
}
