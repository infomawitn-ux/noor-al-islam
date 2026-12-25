import { prayerName } from '../config.js';
import { t as tr } from '../lib/i18n.js';
import { appNow } from '../lib/clock.js';
import { formatTime } from '../lib/settings.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = (n) => String(n).padStart(2, '0');

// Full-screen "it is time for prayer" page. `onClose` should stop the adhan sound.
// `play: true` also plays the adhan from inside the app (the preview button); real alerts get their sound from the phone.
export function showAdhanScreen(prayer, { onClose, play = false, autoCloseMs = 0 } = {}) {
  document.getElementById('adhan-overlay')?.remove();
  const el = document.createElement('div');
  el.id = 'adhan-overlay';
  el.setAttribute('role', 'alertdialog');
  const clock = () => { const n = appNow(); return formatTime(`${pad(n.getHours())}:${pad(n.getMinutes())}`); };
  el.innerHTML = `
    <div class="adhan-box">
      <div class="adhan-now">${esc(prayer === 'test' ? tr('تجربة الأذان') : tr('حان وقت صلاة {p}', { p: prayerName(prayer) }))}</div>
      <div class="adhan-time" id="adhan-clock">${esc(clock())}</div>
      <div class="adhan-err" role="status"></div>
      <div class="adhan-call">${esc(tr('حيّ على الصلاة'))}</div>
      <button class="adhan-stop" data-act="adhan-stop">${esc(tr('إيقاف الأذان وإغلاق'))}</button>
    </div>`;
  document.body.appendChild(el);
  const tick = setInterval(() => { const c = el.querySelector('#adhan-clock'); if (c) c.textContent = clock(); }, 15000);
  let audio = null;
  if (play) {
    const fail = (e) => { const m = el.querySelector('.adhan-err'); if (m) m.textContent = tr('تعذر تشغيل الصوت: {e}', { e: e?.name || e?.message || 'error' }); };
    try { audio = new Audio('./adhan.ogg'); audio.addEventListener?.('error', () => fail({ name: 'MEDIA_ERROR' })); audio.play?.().catch?.(fail); } catch (e) { audio = null; fail(e); }
  }
  let timer = null;
  const close = () => { clearTimeout(timer); clearInterval(tick); if (audio) { audio.pause?.(); audio = null; } el.remove(); onClose?.(); };
  el.querySelector('[data-act=adhan-stop]').addEventListener('click', close);
  if (autoCloseMs) timer = setTimeout(() => { if (el.isConnected) close(); }, autoCloseMs);
  return { close, el };
}
