import { METHODS } from '../lib/settings.js';
import { RECITERS } from '../lib/audio.js';
import { TAFSIRS } from '../lib/tafsir.js';
import { prayerName, ADHAN_PRAYERS } from '../config.js';
import { t as tr, LANGS } from '../lib/i18n.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PREF = 'rf:prefs';
const SIZES = () => [['1.2', tr('صغير')], ['1.4', tr('متوسط')], ['1.7', tr('كبير')], ['2', tr('كبير جداً')]];
const PRIVACY = 'https://infomawitn-ux.github.io/noor-al-islam/privacy.html';
const REPO = 'https://github.com/infomawitn-ux/noor-al-islam';

function readPrefs() {
  try { return { reciter: RECITERS[0].id, tafsir: TAFSIRS[0].id, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; }
  catch { return { reciter: RECITERS[0].id, tafsir: TAFSIRS[0].id }; }
}
function writePrefs(p) { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch { /* storage unavailable */ } }

const opts = (list, cur) => list.map(([v, label]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`).join('');

export function mountSettings(root, deps) {
  const { getSettings, setSetting, setAdhan, onChange, notif, searchCity, saveLocation, useGps, getLabel, version } = deps;

  function render() {
    const s = getSettings();
    const prefs = readPrefs();
    root.innerHTML = `
      <div class="card"><h2>${tr('اللغة')}</h2>
        <label>${tr('لغة التطبيق')} <select data-set="lang">${opts(LANGS, s.lang)}</select></label>
      </div>
      <div class="card"><h2>${tr('الصلاة')}</h2>
        <label>${tr('طريقة الحساب')} <select data-set="method">${opts(METHODS.map((m) => [m.id, tr(m.name)]), s.method)}</select></label>
        <label>${tr('المذهب في العصر')} <select data-set="school">${opts([[0, tr('الجمهور (الشافعي والمالكي والحنبلي)')], [1, tr('الحنفي')]], s.school)}</select></label>
        <label>${tr('تعديل التاريخ الهجري')} <select data-set="hijriAdjust">${opts([[-2, tr('يومان أقل')], [-1, tr('يوم أقل')], [0, tr('بلا تعديل')], [1, tr('يوم أكثر')], [2, tr('يومان أكثر')]], s.hijriAdjust)}</select></label>
      </div>
      <div class="card"><h2>${tr('الأذان')}</h2>
        ${ADHAN_PRAYERS.map((p) => `<label class="chk"><input type="checkbox" data-adhan="${p}"${s.adhan[p] ? ' checked' : ''} /> ${tr('أذان {p}', { p: prayerName(p) })}</label>`).join('')}
        ${notif ? `<button data-act="perm">${tr('فحص الأذونات')}</button> <button data-act="test">${tr('تجربة الأذان بعد 5 ثوانٍ')}</button>` : `<small>${tr('الأذان في الوقت يعمل في تطبيق أندرويد فقط.')}</small>`}
        <div class="status" id="adhan-status" role="status"></div>
      </div>
      <div class="card"><h2>${tr('الموقع')}</h2>
        <div>${tr('الحالي')}: <b id="loc-label">${esc(getLabel() || '—')}</b> <small>(${s.locationMode === 'manual' ? tr('مدينة اخترتها') : 'GPS'})</small></div>
        <button data-act="gps">${tr('استخدام موقعي (GPS)')}</button>
        <form data-form="city" class="search"><input name="city" placeholder="${tr('أو اكتب اسم مدينة')}" /><button>${tr('بحث')}</button></form>
        <ul id="city-list"></ul>
        <div class="status" id="loc-status" role="status"></div>
      </div>
      <div class="card"><h2>${tr('القرآن')}</h2>
        <label>${tr('القارئ')} <select data-pref="reciter">${opts(RECITERS.map((r) => [r.id, tr(r.name)]), prefs.reciter)}</select></label>
        <label>${tr('التفسير')} <select data-pref="tafsir">${opts(TAFSIRS.map((x) => [x.id, tr(x.name)]), prefs.tafsir)}</select></label>
        <label>${tr('حجم خط الآيات')} <select data-set="ayahSize">${opts(SIZES(), String(s.ayahSize))}</select></label>
      </div>
      <div class="card"><h2>${tr('العرض والوحدات')}</h2>
        <label>${tr('صيغة الوقت')} <select data-set="timeFormat">${opts([['24', tr('24 ساعة')], ['12', tr('12 ساعة (ص / م)')]], s.timeFormat)}</select></label>
        <label>${tr('الحرارة')} <select data-set="tempUnit">${opts([['C', tr('سيلسيوس °م')], ['F', tr('فهرنهايت °ف')]], s.tempUnit)}</select></label>
        <label>${tr('المسافة')} <select data-set="distUnit">${opts([['km', tr('كيلومتر')], ['mi', tr('ميل')]], s.distUnit)}</select></label>
      </div>
      <div class="card"><h2>${tr('حول التطبيق')}</h2>
        <img class="about-logo" src="./icon-192.png" alt="" />
        <div>${tr('نور الإسلام')}${version ? ' · ' + tr('الإصدار') + ' ' + esc(version) : ''}</div>
        <small>${tr('تطبيق مجاني بلا إعلانات. حكم الحلال في الماسح تقدير آلي وليس فتوى.')}</small>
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
      if (['school', 'hijriAdjust'].includes(key)) v = Number(v);
      else if (key === 'ayahSize') v = Number(v);
      else if (key === 'method' && v !== 'auto') v = Number(v);
      setSetting(key, v);
      Promise.resolve(onChange(key)).then(() => { if (key === 'lang') render(); });
    } else if (el.dataset.adhan) {
      setAdhan(el.dataset.adhan, el.checked);
      onChange('adhan');
    } else if (el.dataset.pref) {
      const p = readPrefs();
      p[el.dataset.pref] = el.value;
      writePrefs(p);
      onChange('quran');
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
    if (b.dataset.act === 'gps') {
      say('loc-status', tr('جارٍ تحديد موقعك…'));
      try {
        setSetting('locationMode', 'gps');
        await useGps();
        onChange('location');
        render();
      } catch { say('loc-status', tr('تعذر تحديد موقعك. فعّل الموقع وامنح التطبيق الإذن.')); }
    } else if (b.dataset.act === 'perm') {
      say('adhan-status', await notif.check());
      if (await notif.request()) say('adhan-status', tr('الأذونات ممنوحة. سيعمل الأذان في وقته.'));
      else say('adhan-status', tr('الأذونات ناقصة. فعّل الإشعارات والمنبّهات الدقيقة من إعدادات الهاتف ثم أعد المحاولة.'));
    } else if (b.dataset.act === 'test') {
      say('adhan-status', (await notif.test()) ? tr('ستصلك إشعار الأذان بعد 5 ثوانٍ. أبقِ الهاتف مفتوحاً أو أغلق الشاشة.') : tr('تعذر إرسال التجربة. تحقق من الأذونات.'));
    }
  });

  render();
  return { render };
}
