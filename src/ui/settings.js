import { t as tr, LANGS } from '../lib/i18n.js';
import { CREDITS } from '../lib/credits.js';
import { appNow, setAppTime, nudgeClock, resetClock, toInputValue, fromInputValue } from '../lib/clock.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PRIVACY = 'https://infomawitn-ux.github.io/noor-al-islam/privacy.html';
const REPO = 'https://github.com/infomawitn-ux/noor-al-islam';


const opts = (list, cur) => list.map(([v, label]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`).join('');

export function mountSettings(root, deps) {
  const { getSettings, setSetting, setAdhan, onChange, notif, searchCity, saveLocation, useGps, getLabel, version, checkNow } = deps;

  function render() {
    const s = getSettings();
    root.innerHTML = `
      <div class="card"><h2>${tr('اللغة')}</h2>
        <label>${tr('لغة التطبيق')} <select data-set="lang">${opts(LANGS, s.lang)}</select></label>
      </div>
      <div class="card"><h2>${tr('ساعة التطبيق')}</h2>
        <div>${tr('الوقت الآن في التطبيق')}: <b id="clock-now" dir="ltr">${esc(toInputValue(appNow()).replace('T', ' '))}</b></div>
        <small>${s.clockOffsetSec ? tr('الساعة مضبوطة يدوياً (الفرق {n} ثانية عن الهاتف).', { n: s.clockOffsetSec }) : tr('الساعة تتبع ساعة الهاتف.')}</small>
        <label>${tr('اضبط التاريخ والوقت')} <input type="datetime-local" step="1" id="clock-input" value="${toInputValue(appNow())}" /></label>
        <button data-act="clock-apply">${tr('تطبيق')}</button>
        <div class="clock-nudge"><button data-act="clock-nudge" data-s="-60">−1 ${tr('دقيقة')}</button><button data-act="clock-nudge" data-s="-1">−1 ${tr('ثانية')}</button><button data-act="clock-nudge" data-s="1">+1 ${tr('ثانية')}</button><button data-act="clock-nudge" data-s="60">+1 ${tr('دقيقة')}</button></div>
        <button data-act="clock-reset">${tr('مزامنة مع ساعة الهاتف')}</button>
      </div>
      <div class="card"><h2>${tr('الموقع')}</h2>
        <div>${tr('الحالي')}: <b id="loc-label">${esc(getLabel() || '—')}</b> <small>(${s.locationMode === 'manual' ? tr('مدينة اخترتها') : 'GPS'})</small></div>
        <button data-act="gps">${tr('استخدام موقعي (GPS)')}</button>
        <form data-form="city" class="search"><input name="city" placeholder="${tr('أو اكتب اسم مدينة')}" /><button>${tr('بحث')}</button></form>
        <ul id="city-list"></ul>
        <div class="status" id="loc-status" role="status"></div>
      </div>
      <div class="card"><h2>${tr('العرض والوحدات')}</h2>
        <label>${tr('صيغة الوقت')} <select data-set="timeFormat">${opts([['24', tr('24 ساعة')], ['12', tr('12 ساعة (ص / م)')]], s.timeFormat)}</select></label>
        <label>${tr('الحرارة')} <select data-set="tempUnit">${opts([['C', tr('سيلسيوس °م')], ['F', tr('فهرنهايت °ف')]], s.tempUnit)}</select></label>
        <label>${tr('المسافة')} <select data-set="distUnit">${opts([['km', tr('كيلومتر')], ['mi', tr('ميل')]], s.distUnit)}</select></label>
      </div>
      <div class="card"><h2>${tr('الشاشة الرئيسية')}</h2>
        <label class="chk"><input type="checkbox" data-bool="showLive"${s.showLive ? ' checked' : ''} /> ${tr('إظهار البث المباشر من مكة أسفل الشاشة الرئيسية')}</label>
        <button data-act="offline-pack">⬇ ${tr('العمل بدون إنترنت')}</button>
        ${deps.store ? '' : `<label class="chk"><input type="checkbox" data-bool="updateCheck"${s.updateCheck ? ' checked' : ''} /> ${tr('تنبيهي عند صدور إصدار جديد')}</label>
        <button data-act="check-update">${tr('تحقق من التحديثات الآن')}</button>
        <div id="update-status" class="status"></div>`}
      </div>
      <div class="card"><h2>${tr('حول التطبيق')}</h2>
        <img class="about-logo" src="./icon-192.png" alt="" />
        <div>${tr('مِشكاة')}${version ? ' · ' + tr('الإصدار') + ' ' + esc(version) : ''}</div>
        <small>${tr('تطبيق مجاني بلا إعلانات. حكم الحلال في الماسح تقدير آلي وليس فتوى.')}</small>
        <details class="credits"><summary>${tr('المصادر والشكر')}</summary>
          <ul>${CREDITS.map((c) => `<li>${tr(c.label)}: ${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a>` : esc(tr(c.name))}${c.licence ? ` <small>(${esc(tr(c.licence))})</small>` : ''}${c.audio ? `<div><small>${tr('إذن المؤذن بصوته')}</small><audio controls preload="none" src="${esc(c.audio)}" style="width:100%"></audio></div>` : ''}</li>`).join('')}</ul>
          <small>${tr('نشكر كل هؤلاء على إتاحة بياناتهم مجاناً. حقوق كل مصدر محفوظة لأصحابه.')}</small>
        </details>
        <ul>
          <li><a href="${REPO}/blob/main/CREDITS.md" target="_blank" rel="noopener">${tr('المصادر والشكر')}</a></li>
          <li><a href="${PRIVACY}" target="_blank" rel="noopener">${tr('سياسة الخصوصية')}</a></li>
          <li><a href="${REPO}/issues" target="_blank" rel="noopener">${tr('الإبلاغ عن مشكلة')}</a></li>
        </ul>
      </div>`;
  }

  const say = (id, msg) => { const el = root.querySelector('#' + id); if (el) el.textContent = msg || ''; };

  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.set) {
      const key = el.dataset.set;
      let v = el.value;
      setSetting(key, v);
      Promise.resolve(onChange(key)).then(() => { if (key === 'lang') render(); });
    } else if (el.dataset.bool) {
      setSetting(el.dataset.bool, el.checked);
      onChange(el.dataset.bool);
    }
  });

  root.addEventListener('submit', async (e) => {
    if (e.target.dataset.form !== 'city') return;
    e.preventDefault();
    const q = e.target.querySelector('input[name=city]').value.trim();
    if (!q) return;
    say('loc-status', tr('جارٍ البحث…'));
    const list = await searchCity(q).catch(() => []);
    say('loc-status', list.length ? '' : tr('لا نتائج'));
    const ul = root.querySelector('#city-list');
    ul.innerHTML = list.map((r, i) => `<li><button data-act="pick" data-i="${i}">${esc(r.label)}</button></li>`).join('');
    ul.onclick = (ev) => {
      const b = ev.target.closest('button[data-act=pick]');
      if (!b) return;
      saveLocation(list[+b.dataset.i]);
      setSetting('locationMode', 'manual');
      onChange('location');
      render();
    };
  });

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'offline-pack') { deps.openOffline?.(); return; }
    if (act === 'clock-apply') {
      const d = fromInputValue(root.querySelector('#clock-input').value);
      if (d) { setAppTime(d); onChange('clockOffsetSec'); render(); }
    } else if (act === 'clock-nudge') {
      nudgeClock(Number(b.dataset.s)); onChange('clockOffsetSec'); render();
    } else if (act === 'clock-reset') {
      resetClock(); onChange('clockOffsetSec'); render();
    }
    if (act === 'check-update') {
      say('update-status', tr('جارٍ التحقق…'));
      const r = checkNow ? await checkNow() : { state: 'error' };
      say('update-status', r.state === 'new' ? tr('يوجد إصدار جديد {v}. ستجد زر «تحديث» أعلى الشاشة الرئيسية.', { v: r.update.version })
        : r.state === 'current' ? tr('أنت تستخدم أحدث إصدار.') : tr('تعذر التحقق. تأكد من الاتصال بالإنترنت.'));
    }
    if (b.dataset.act === 'gps') {
      say('loc-status', tr('جارٍ تحديد موقعك…'));
      try {
        setSetting('locationMode', 'gps');
        await useGps();
        onChange('location');
        render();
      } catch { say('loc-status', tr('تعذر تحديد موقعك. فعّل الموقع وامنح التطبيق الإذن.')); }
    }
  });

  render();
  return { render };
}
