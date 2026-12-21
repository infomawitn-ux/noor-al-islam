import { PRAYER_ORDER, prayerName, LIVE_STREAM_URL } from '../config.js';
import { t } from '../lib/i18n.js';
import { weatherText } from '../lib/weather.js';
import { nextPrayer, nightTimes } from '../lib/prayer.js';
import { formatGregorian, formatHijri } from '../lib/dates.js';
import { formatTime, formatTemp, getSettings } from '../lib/settings.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = (n) => String(n).padStart(2, '0');

export function formatCountdown(ms, withSeconds = true) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const hm = `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}`;
  return withSeconds ? `${hm}:${pad(s % 60)}` : hm;
}

export function renderHome(root, state) {
  if (state.error === 'no-data') {
    root.innerHTML = `<div class="card">${t('لا اتصال ولا بيانات محفوظة. تحقق من الإنترنت ثم أعد المحاولة.')}</div>`;
    return;
  }
  if (state.error === 'no-location') {
    root.innerHTML = `<div class="card"><p>${t('تعذر تحديد موقعك. اكتب اسم مدينتك:')}</p>
      <form id="city-form"><input name="city" placeholder="${t('مثال: الرباط')}" /><button>${t('بحث')}</button></form>
      <ul id="city-results"></ul></div>`;
    return;
  }
  const { now, today, tomorrow, weather, location } = state;
  const next = nextPrayer(today.times, tomorrow?.times, now, today.tz || null);
  const st = getSettings();
  const showSunrise = st.showSunrise !== false;
  const sec = st.showSeconds !== false;
  const rows = PRAYER_ORDER.filter((p) => showSunrise || p !== 'Sunrise').map((p) => {
    const cls = next && next.name === p ? 'prayer-row next' : 'prayer-row';
    return `<div class="${cls}"><span>${prayerName(p)}</span><span>${esc(formatTime(today.times[p]))}</span></div>`;
  }).join('');
  const nextHtml = next
    ? `<div class="card next-card"><div>${t('الصلاة القادمة')}: <b>${prayerName(next.name)}</b></div>
       <div class="countdown" data-at="${next.at.getTime()}" data-sec="${sec ? 1 : 0}">${formatCountdown(next.at - now, sec)}</div></div>`
    : `<div class="card">${t('أوقات الصلاة غير متاحة لهذا الموقع اليوم.')}</div>`;
  const nt = st.showNight !== false ? nightTimes(today.times, tomorrow?.times, st.imsakMinutes) : null;
  const night = nt ? `<div class="card night"><b>${t('الصيام والليل')}</b>
      ${nt.Imsak ? `<div class="night-row"><span>${t('الإمساك')}</span><span>${esc(formatTime(nt.Imsak))}</span></div>` : ''}
      ${nt.Midnight ? `<div class="night-row"><span>${t('منتصف الليل')}</span><span>${esc(formatTime(nt.Midnight))}</span></div>` : ''}
      ${nt.LastThird ? `<div class="night-row"><span>${t('الثلث الأخير من الليل')}</span><span>${esc(formatTime(nt.LastThird))}</span></div>` : ''}</div>` : '';
  const stream = LIVE_STREAM_URL
    ? `<iframe class="stream" src="${esc(LIVE_STREAM_URL)}" allow="autoplay; encrypted-media" allowfullscreen></iframe>`
    : '';
  root.innerHTML = `
    ${nextHtml}
    <div class="card dates">${st.dateMode === 'hijri' ? '' : `<div>${formatGregorian(now)}</div>`}${st.dateMode === 'greg' ? '' : `<div>${formatHijri(today.hijri)}</div>`}</div>
    <div class="card weather">${weather ? `${formatTemp(weather.tempC)} · ${esc(weather.code != null ? weatherText(weather.code) : t(weather.textAr))}` : t('الطقس غير متاح')} <small>${esc(location?.label || '')}</small></div>
    <div class="card">${rows}<button class="linkbtn" data-act="qibla">🧭 ${t('اتجاه القبلة')}</button><button class="linkbtn" data-act="prayer-settings">⚙ ${t('إعدادات الصلاة')}</button></div>
    ${night}
    ${stream ? `<div class="card"><div>${t('بث مباشر من مكة')}</div>${stream}</div>` : ''}`;
}

export function startCountdown(root) {
  return setInterval(() => {
    const el = root.querySelector('.countdown');
    if (!el) return;
    el.textContent = formatCountdown(Number(el.dataset.at) - Date.now(), el.dataset.sec !== '0');
  }, 1000);
}
