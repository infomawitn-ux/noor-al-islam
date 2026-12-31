import { t } from './i18n.js';
import { cacheGet, cacheSet, cacheGetStale } from './cache.js';
import { service } from './services.js';

export function weatherText(code) {
  if (code === 0) return t('صافٍ');
  if (code >= 1 && code <= 3) return t(code === 1 ? 'غالباً صافٍ' : code === 2 ? 'غائم جزئياً' : 'غائم');
  if (code === 45 || code === 48) return t('ضباب');
  if (code >= 51 && code <= 67) return t(code <= 57 ? 'رذاذ' : 'مطر');
  if (code >= 71 && code <= 77) return t('ثلج');
  if (code >= 80 && code <= 82) return t('زخات مطر');
  if (code >= 95) return t('عاصفة رعدية');
  return t('غير معروف');
}

export async function fetchWeather(lat, lon) {
  const key = `weather:${lat.toFixed(2)},${lon.toFixed(2)}`;
  const fresh = cacheGet(key);
  if (fresh) return fresh;
  try {
    const res = await fetch(`${service('weather')}?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`);
    if (!res.ok) throw new Error('http ' + res.status);
    const { current } = await res.json();
    const out = { tempC: Math.round(current.temperature_2m), code: current.weather_code, textAr: weatherText(current.weather_code) };
    cacheSet(key, out, 30 * 60 * 1000);
    return out;
  } catch (e) {
    const stale = cacheGetStale(key);
    if (stale) return stale;
    throw new Error(t('الطقس غير متاح'));
  }
}
