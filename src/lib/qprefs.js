import { RECITERS } from './audio.js';
import { tafsirById } from './tafsir.js';

// Reciter and tafsir choice (shared by the Quran screen and its settings).
const PREF = 'rf:prefs';
const defaults = () => ({ reciter: RECITERS[0].id, tafsir: 'muyassar', translation: 'auto' });
// choices saved by earlier versions
const OLD = { 'ar.jalalayn': 'shafii', 'ar.qurtubi': 'maliki' };

export function loadPrefs() {
  try {
    const p = { ...defaults(), ...JSON.parse(localStorage.getItem(PREF) || '{}') };
    p.tafsir = OLD[p.tafsir] ?? tafsirById(p.tafsir).id;
    return p;
  } catch { return defaults(); }
}
export function savePrefs(p) { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch { /* storage unavailable */ } }
