import { offlineNow } from '../lib/online.js';
import { t as tr } from '../lib/i18n.js';
import { prayerName } from '../config.js';
import { liveVideoId, embedUrl, LIVE_PAGE } from '../lib/live.js';
import { nextPrayer } from '../lib/prayer.js';
import { formatGregorian, formatHijri } from '../lib/dates.js';
import { formatTime, getSettings, setSetting, alertFor } from '../lib/settings.js';
import { appNow } from '../lib/clock.js';

const pad = (n) => String(n).padStart(2, '0');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const svg = (body) => `<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
export const ICONS = {
  home: svg('<path d="M8 40V26h32v14M6 40h36"/><path d="M12 26c0-8 5-12 12-12s12 4 12 12"/><path d="M24 14V8m-2-2a2.5 2.5 0 1 0 4 2"/><path d="M20 40v-7a4 4 0 0 1 8 0v7"/>'),
  quran: svg('<path d="M24 11c-4-3-10-4-17-3v28c7-1 13 0 17 3 4-3 10-4 17-3V8c-7-1-13 0-17 3z"/><path d="M24 11v28"/><path d="M13 17h6M13 23h6M29 17h6M29 23h6"/>'),
  'map-tab': svg('<path d="M6 12l12-4 12 4 12-4v28l-12 4-12-4-12 4z"/><path d="M18 8v28M30 12v28"/><circle cx="24" cy="22" r="3"/>'),
  guide: svg('<circle cx="24" cy="24" r="17"/><path d="M30 18l-3.5 8.5L18 30l3.5-8.5z"/><circle cx="24" cy="24" r="1.2" fill="currentColor"/>'),
  'cal-greg': svg('<rect x="7" y="10" width="34" height="30" rx="4"/><path d="M7 19h34M16 6v8M32 6v8"/><path d="M15 26h4M22 26h4M29 26h4M15 33h4M22 33h4M29 33h4"/>'),
  'cal-hijri': svg('<rect x="7" y="10" width="34" height="30" rx="4"/><path d="M7 19h34M16 6v8M32 6v8"/><path d="M28 24a6.5 6.5 0 1 0 0 11 5 5 0 0 1 0-11z"/>'),
  ai: svg('<rect x="9" y="13" width="30" height="24" rx="8"/><path d="M24 13V7M5 22v7M43 22v7"/><circle cx="18" cy="24" r="2.5"/><circle cx="30" cy="24" r="2.5"/><path d="M19 31h10"/>'),
  adhkar: svg('<circle cx="24" cy="7" r="3"/><circle cx="34" cy="12" r="3"/><circle cx="37" cy="22" r="3"/><circle cx="31" cy="31" r="3"/><circle cx="17" cy="31" r="3"/><circle cx="11" cy="22" r="3"/><circle cx="14" cy="12" r="3"/><path d="M24 34v9m-4 0h8"/>'),
  scan: svg('<path d="M8 16v-5a3 3 0 0 1 3-3h5M32 8h5a3 3 0 0 1 3 3v5M40 32v5a3 3 0 0 1-3 3h-5M16 40h-5a3 3 0 0 1-3-3v-5"/><path d="M15 17v14M20 17v14M25 17v14M30 17v14M34 17v14"/>'),
};
export const CALENDARS = [['cal-greg', 'التقويم الميلادي'], ['cal-hijri', 'التقويم الهجري']];
export const TILES = [
  ['home', 'الصلاة'], ['quran', 'القرآن'], ['map-tab', 'الخريطة'], ['guide', 'الدليل'], ['scan', 'المنتجات'], ['ai', 'الذكاء الاصطناعي'], ['adhkar', 'الأذكار'],
];

// deps: { open(tab), getData() -> { today, tomorrow, location } | null, getUpdate() -> { version, url } | null, dismissUpdate(version) }
export function mountDashboard(root, deps) {
  let timer = null;
  let locMsg = '';

  // Android 14+ withholds the full-screen alert from most apps until the user allows it: ask where they will see it.
  let screenBlocked = false;
  const wantsScreen = () => { const s = getSettings(); return !!s.adhanScreen && ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].some((p) => alertFor(s, p) === 'adhan'); };
  const screenAsk = () => `<div class="update screen-ask" role="alert"><span>${esc(tr('لتظهر شاشة الأذان والهاتف مقفل، اسمح للتطبيق بالعرض بملء الشاشة.'))}</span><button data-act="screen-allow">${esc(tr('السماح'))}</button></div>`;
  function paintScreenAsk() {
    root.querySelector('.screen-ask')?.remove();
    if (screenBlocked && wantsScreen()) root.insertAdjacentHTML('afterbegin', screenAsk());
  }
  async function checkScreen() {
    if (!deps.screenAllowed) return;
    screenBlocked = !(await deps.screenAllowed());
    paintScreenAsk();
  }
  const onVisible = () => { if (!document.hidden) checkScreen(); };

  function renderTiles() {
    return TILES.map(([id, ar]) => `<button class="tile" data-open="${id}"><span class="tile-ic">${ICONS[id]}</span><span class="tile-name">${esc(tr(ar))}</span></button>`).join('');
  }

  function render() {
    const live = getSettings().showLive !== false;
    const up = deps.getUpdate?.();
    root.innerHTML = `
      ${up ? `<div class="update" role="alert"><span>${esc(tr('يوجد إصدار جديد {v}', { v: up.version }))}</span><a class="update-go" href="${esc(up.url)}" target="_blank" rel="noopener">${esc(tr('تحديث'))}</a><button data-act="update-later">${esc(tr('لاحقاً'))}</button></div>` : ''}
      <div class="hero">
        <div class="hero-clock" dir="ltr"><span id="d-time"></span><small id="d-sec"></small></div>
        <div class="hero-date" id="d-date"></div>
        <div class="hero-next" id="d-next"></div>
        <button class="hero-loc" id="d-loc" data-act="locate" aria-label="${esc(tr('تحديد موقعي'))}"></button>
      </div>
      <nav class="cals" aria-label="${esc(tr('التقويم'))}">${CALENDARS.map(([id, ar]) => `<button class="cal-tile" data-open="${id}"><span class="tile-ic">${ICONS[id]}</span><span class="tile-name">${esc(tr(ar))}</span></button>`).join('')}</nav>
      <nav class="tiles" aria-label="${esc(tr('الميزات'))}">${renderTiles()}</nav>
      ${getSettings().offlineAsk ? '' : `<div class="card offline-ask"><div><b>${esc(tr('هل تريد استعمال التطبيق بدون إنترنت؟'))}</b></div>
        <button data-open="offline-pack">${esc(tr('نعم، أرني الخيارات'))}</button><button data-act="offline-later">${esc(tr('ليس الآن'))}</button></div>`}
      ${live ? `<div class="card live"><div class="live-title">${esc(tr('بث مباشر من مكة'))}</div>
        <div class="live-box" id="live-box"><button class="live-play" data-act="live">▶ ${esc(tr('تشغيل البث المباشر'))}</button></div>
        <a class="live-yt" href="${esc(LIVE_PAGE)}" target="_blank" rel="noopener">${esc(tr('فتح البث في يوتيوب'))}</a></div>` : ''}`;
    tick();
    paintScreenAsk();
  }

  function tick() {
    const now = appNow();
    const el = (id) => root.querySelector('#' + id);
    if (!el('d-time')) return;
    el('d-time').textContent = formatTime(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
    el('d-sec').textContent = `:${pad(now.getSeconds())}`;
    const data = deps.getData?.();
    const mode = getSettings().dateMode;
    el('d-date').innerHTML = [mode === 'hijri' ? '' : formatGregorian(now), mode === 'greg' || !data ? '' : formatHijri(data.today.hijri)].filter(Boolean).map((x) => `<div>${esc(x)}</div>`).join('');
    el('d-loc').textContent = locMsg || (data?.location?.label ? '📍 ' + data.location.label.split(',')[0] : '📍 ' + tr('تحديد موقعي'));
    const next = data ? nextPrayer(data.today.times, data.tomorrow?.times, now, data.today.tz || null) : null;
    if (next) {
      const s = Math.max(0, Math.floor((next.at - now) / 1000));
      const left = getSettings().showSeconds === false ? `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}` : `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
      el('d-next').innerHTML = `${esc(tr('الصلاة القادمة'))}: <b>${esc(prayerName(next.name))}</b> <span dir="ltr">${left}</span>`;
    } else el('d-next').textContent = '';
  }

  // one download at a time, followed until the installer opens
  let updating = false;
  async function follow(url, version) {
    const say = (text) => { const el = root.querySelector('.update span'); if (el) el.textContent = text; };
    updating = true;
    try {
      let res = await deps.downloadUpdate(url, version);
      if (!res) { say(tr('بدأ التنزيل. عند انتهائه اضغط الإشعار في أعلى الهاتف ثم «تثبيت».')); return; }
      while (res.state !== 'ready') {
        say(tr('جارٍ التنزيل… {p}٪', { p: res.percent || 0 }));
        await new Promise((done) => setTimeout(done, deps.updatePollMs || 1500));
        res = await deps.downloadUpdate(url, version);
      }
      say(tr('اكتمل التنزيل. اضغط «تثبيت» في النافذة التي تظهر.'));
      const button = root.querySelector('.update-go'); if (button) button.textContent = tr('تثبيت');
    } catch {
      say(tr('تعذر بدء التنزيل. افتح الرابط من متصفح الهاتف.'));
    } finally {
      updating = false;
    }
  }

  root.addEventListener('click', (e) => {
    const tile = e.target.closest('[data-open]');
    if (tile) { deps.open(tile.dataset.open); return; }
    if (e.target.closest('[data-act=screen-allow]')) { deps.openScreenSettings?.(); return; }
    if (e.target.closest('[data-act=offline-later]')) { setSetting('offlineAsk', 'no'); root.querySelector('.offline-ask')?.remove(); return; }
    const go = e.target.closest('.update-go');
    if (go && deps.downloadUpdate) {
      e.preventDefault();
      if (!updating) follow(go.getAttribute('href'), deps.getUpdate?.()?.version);
      return;
    }
    if (e.target.closest('[data-act=update-later]')) {
      deps.dismissUpdate?.(deps.getUpdate?.()?.version);
      root.querySelector('.update')?.remove();
      return;
    }
    if (e.target.closest('[data-act=locate]')) {
      if (locMsg || !deps.locate) return;
      locMsg = tr('جارٍ تحديد موقعك…'); tick();
      deps.locate().then((name) => { locMsg = ''; if (name) { locMsg = '📍 ' + name; setTimeout(() => { locMsg = ''; tick(); }, 4000); } tick(); })
        .catch(() => { locMsg = tr('تعذر تحديد موقعك. فعّل الموقع وامنح التطبيق الإذن.'); tick(); setTimeout(() => { locMsg = ''; tick(); }, 5000); });
      return;
    }
    if (e.target.closest('[data-act=live]')) {
      const box = root.querySelector('#live-box');
      if (offlineNow()) {
        box.querySelector('small')?.remove();
        box.insertAdjacentHTML('beforeend', `<small role="status">${esc(tr('لا يوجد اتصال بالإنترنت. هذه النافذة تحتاج إليه.'))}</small>`);
        return;
      }
      box.textContent = tr('جارٍ التحميل…');
      liveVideoId().then((id) => {
        box.innerHTML = `<iframe class="stream" src="${esc(embedUrl(id))}" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`;
      });
    }
  });

  render();
  checkScreen();
  document.addEventListener('visibilitychange', onVisible);
  timer = setInterval(tick, 1000);
  return { render, tick, stop: () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); } };
}
