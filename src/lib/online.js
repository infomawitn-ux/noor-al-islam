// The screens that cannot do their work without internet say so, and stop saying it when it returns.
import { t } from './i18n.js';

export const NEEDS_NET = new Set(['map-tab', 'guide', 'scan', 'ai', 'offline-pack']);
export const offlineNow = () => globalThis.navigator?.onLine === false;

export function netNote(section) {
  if (!section) return;
  section.querySelector(':scope > .net-note')?.remove();
  if (!offlineNow() || !NEEDS_NET.has(section.id)) return;
  const note = document.createElement('div');
  note.className = 'card net-note';
  note.setAttribute('role', 'status');
  note.textContent = t('لا يوجد اتصال بالإنترنت. هذه النافذة تحتاج إليه.');
  section.prepend(note);
}
