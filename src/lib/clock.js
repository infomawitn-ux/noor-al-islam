import { getSettings, setSetting } from './settings.js';

// The app's own clock: the phone's clock plus a manual correction the user can set.
export const clockOffsetMs = () => (Number(getSettings().clockOffsetSec) || 0) * 1000;
export const appNow = () => new Date(Date.now() + clockOffsetMs());

// Make the app's clock show `target` right now.
export function setAppTime(target) {
  const ms = target instanceof Date ? target.getTime() : NaN;
  if (Number.isNaN(ms)) return getSettings();
  return setSetting('clockOffsetSec', Math.round((ms - Date.now()) / 1000));
}
export const nudgeClock = (seconds) => setSetting('clockOffsetSec', (Number(getSettings().clockOffsetSec) || 0) + seconds);
export const resetClock = () => setSetting('clockOffsetSec', 0);

const pad = (n) => String(n).padStart(2, '0');
// Value for <input type="datetime-local" step="1">.
export const toInputValue = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
export function fromInputValue(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(v || '');
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : null;
}
