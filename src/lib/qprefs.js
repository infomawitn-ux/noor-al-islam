import { RECITERS } from './audio.js';
import { TAFSIRS } from './tafsir.js';

// Reciter and tafsir choice (shared by the Quran screen and its settings).
const PREF = 'rf:prefs';
const defaults = () => ({ reciter: RECITERS[0].id, tafsir: TAFSIRS[0].id });

export function loadPrefs() {
  try { return { ...defaults(), ...JSON.parse(localStorage.getItem(PREF) || '{}') }; } catch { return defaults(); }
}
export function savePrefs(p) { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch { /* storage unavailable */ } }
