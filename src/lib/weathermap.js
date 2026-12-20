import { t } from './i18n.js';
import { weatherText } from './weather.js';

export const radarTileUrl = (host, path) => `${host}${path}/256/{z}/{x}/{y}/2/1_1.png`;

export async function fetchRadar() {
  const res = await fetch('https://api.rainviewer.com/public/weather-maps.json');
  if (!res.ok) throw new Error(t('الرادار غير متاح'));
  const j = await res.json();
  const last = j.radar.past.at(-1);
  return { host: j.host, path: last.path, time: last.time };
}

export async function fetchPointWeather(lat, lon) {
  const wRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,wind_speed_10m,weather_code`);
  if (!wRes.ok) throw new Error(t('الطقس غير متاح'));
  const { current } = await wRes.json();
  let waveM = null;
  try {
    const mRes = await fetch(`https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lon}&current=wave_height`);
    if (mRes.ok) waveM = (await mRes.json()).current?.wave_height ?? null;
  } catch { /* inland point: no marine data */ }
  return { tempC: Math.round(current.temperature_2m), windKmh: Math.round(current.wind_speed_10m), textAr: weatherText(current.weather_code), waveM };
}
