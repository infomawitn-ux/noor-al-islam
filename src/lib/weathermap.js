import { t } from './i18n.js';
import { weatherText } from './weather.js';
import { service } from './services.js';


export async function fetchPointWeather(lat, lon) {
  const wRes = await fetch(`${service('weather')}?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m,weather_code`);
  if (!wRes.ok) throw new Error(t('الطقس غير متاح'));
  const { current } = await wRes.json();
  let waveM = null;
  try {
    const mRes = await fetch(`${service('marine')}?latitude=${lat}&longitude=${lon}&current=wave_height`);
    if (mRes.ok) waveM = (await mRes.json()).current?.wave_height ?? null;
  } catch { /* inland point: no marine data */ }
  return { tempC: Math.round(current.temperature_2m), windKmh: Math.round(current.wind_speed_10m), textAr: weatherText(current.weather_code), waveM };
}
