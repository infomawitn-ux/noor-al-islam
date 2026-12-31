import { t } from './i18n.js';
import { cacheGet, cacheSet, cacheGetStale } from './cache.js';
import { service } from './services.js';

export const TAFSIRS = [
  { id: 'ar.muyassar', name: 'التفسير الميسر' },
  { id: 'ar.jalalayn', name: 'تفسير الجلالين' },
  { id: 'ar.qurtubi', name: 'تفسير القرطبي' },
  { id: 'ar.waseet', name: 'التفسير الوسيط' },
  { id: 'ar.baghawi', name: 'تفسير البغوي' },
];

export async function fetchTafsir(global, edition) {
  const key = `tafsir:${edition}:${global}`;
  const hit = cacheGet(key) ?? cacheGetStale(key);
  if (hit) return hit;
  try {
    const res = await fetch(`${service('alquran')}/ayah/${global}/${edition}`);
    if (!res.ok) throw new Error('http ' + res.status);
    const { data } = await res.json();
    cacheSet(key, data.text, 3650 * 86400000);
    return data.text;
  } catch {
    throw new Error(t('التفسير غير متاح بدون اتصال'));
  }
}
