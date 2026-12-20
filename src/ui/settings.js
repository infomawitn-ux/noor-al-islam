import { METHODS } from '../lib/settings.js';
import { RECITERS } from '../lib/audio.js';
import { TAFSIRS } from '../lib/tafsir.js';
import { PRAYER_NAMES_AR, ADHAN_PRAYERS } from '../config.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PREF = 'rf:prefs';
const SIZES = [['1.2', 'صغير'], ['1.4', 'متوسط'], ['1.7', 'كبير'], ['2', 'كبير جداً']];
const PRIVACY = 'https://infomawitn-ux.github.io/noor-al-islam/privacy.html';
const REPO = 'https://github.com/infomawitn-ux/noor-al-islam';

function readPrefs() {
  try { return { reciter: RECITERS[0].id, tafsir: TAFSIRS[0].id, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; }
  catch { return { reciter: RECITERS[0].id, tafsir: TAFSIRS[0].id }; }
}
function writePrefs(p) { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch { /* storage unavailable */ } }

const opts = (list, cur) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(t)}</option>`).join('');

export function mountSettings(root, deps) {
  const { getSettings, setSetting, setAdhan, onChange, notif, searchCity, saveLocation, useGps, getLabel, version } = deps;

  function render() {
    const s = getSettings();
    const prefs = readPrefs();
    root.innerHTML = `
      <div class="card"><h2>الصلاة</h2>
        <label>طريقة الحساب <select data-set="method">${opts(METHODS.map((m) => [m.id, m.name]), s.method)}</select></label>
        <label>المذهب في العصر <select data-set="school">${opts([[0, 'الجمهور (الشافعي والمالكي والحنبلي)'], [1, 'الحنفي']], s.school)}</select></label>
        <label>تعديل التاريخ الهجري <select data-set="hijriAdjust">${opts([[-2, 'يومان أقل'], [-1, 'يوم أقل'], [0, 'بلا تعديل'], [1, 'يوم أكثر'], [2, 'يومان أكثر']], s.hijriAdjust)}</select></label>
      </div>
      <div class="card"><h2>الأذان</h2>
        ${ADHAN_PRAYERS.map((p) => `<label class="chk"><input type="checkbox" data-adhan="${p}"${s.adhan[p] ? ' checked' : ''} /> أذان ${PRAYER_NAMES_AR[p]}</label>`).join('')}
        ${notif ? '<button data-act="perm">فحص الأذونات</button> <button data-act="test">تجربة الأذان بعد 5 ثوانٍ</button>' : '<small>الأذان في الوقت يعمل في تطبيق أندرويد فقط.</small>'}
        <div class="status" id="adhan-status" role="status"></div>
      </div>
      <div class="card"><h2>الموقع</h2>
        <div>الحالي: <b id="loc-label">${esc(getLabel() || '—')}</b> <small>(${s.locationMode === 'manual' ? 'مدينة اخترتها' : 'GPS'})</small></div>
        <button data-act="gps">استخدام موقعي (GPS)</button>
        <form data-form="city" class="search"><input name="city" placeholder="أو اكتب اسم مدينة" /><button>بحث</button></form>
        <ul id="city-list"></ul>
        <div class="status" id="loc-status" role="status"></div>
      </div>
      <div class="card"><h2>القرآن</h2>
        <label>القارئ <select data-pref="reciter">${opts(RECITERS.map((r) => [r.id, r.name]), prefs.reciter)}</select></label>
        <label>التفسير <select data-pref="tafsir">${opts(TAFSIRS.map((t) => [t.id, t.name]), prefs.tafsir)}</select></label>
        <label>حجم خط الآيات <select data-set="ayahSize">${opts(SIZES, String(s.ayahSize))}</select></label>
      </div>
      <div class="card"><h2>العرض والوحدات</h2>
        <label>صيغة الوقت <select data-set="timeFormat">${opts([['24', '24 ساعة'], ['12', '12 ساعة (ص / م)']], s.timeFormat)}</select></label>
        <label>الحرارة <select data-set="tempUnit">${opts([['C', 'سيلسيوس °م'], ['F', 'فهرنهايت °ف']], s.tempUnit)}</select></label>
        <label>المسافة <select data-set="distUnit">${opts([['km', 'كيلومتر'], ['mi', 'ميل']], s.distUnit)}</select></label>
      </div>
      <div class="card"><h2>حول التطبيق</h2>
        <img class="about-logo" src="./icon-192.png" alt="" />
        <div>نور الإسلام${version ? ' · الإصدار ' + esc(version) : ''}</div>
        <small>تطبيق مجاني بلا إعلانات. حكم الحلال في الماسح تقدير آلي وليس فتوى.</small>
        <ul>
          <li><a href="${REPO}/blob/main/CREDITS.md" target="_blank" rel="noopener">المصادر والشكر</a></li>
          <li><a href="${PRIVACY}" target="_blank" rel="noopener">سياسة الخصوصية</a></li>
          <li><a href="${REPO}/issues" target="_blank" rel="noopener">الإبلاغ عن مشكلة</a></li>
        </ul>
      </div>`;
  }

  const say = (id, msg) => { const el = root.querySelector('#' + id); if (el) el.textContent = msg || ''; };

  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.set) {
      const key = t.dataset.set;
      let v = t.value;
      if (['school', 'hijriAdjust'].includes(key)) v = Number(v);
      else if (key === 'ayahSize') v = Number(v);
      else if (key === 'method' && v !== 'auto') v = Number(v);
      setSetting(key, v);
      onChange(key);
    } else if (t.dataset.adhan) {
      setAdhan(t.dataset.adhan, t.checked);
      onChange('adhan');
    } else if (t.dataset.pref) {
      const p = readPrefs();
      p[t.dataset.pref] = t.value;
      writePrefs(p);
      onChange('quran');
    }
  });

  root.addEventListener('submit', async (e) => {
    if (e.target.dataset.form !== 'city') return;
    e.preventDefault();
    const q = e.target.querySelector('input[name=city]').value.trim();
    if (!q) return;
    say('loc-status', 'جارٍ البحث…');
    const list = await searchCity(q).catch(() => []);
    say('loc-status', list.length ? '' : 'لا نتائج');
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
      say('loc-status', 'جارٍ تحديد موقعك…');
      try {
        setSetting('locationMode', 'gps');
        await useGps();
        onChange('location');
        render();
      } catch { say('loc-status', 'تعذر تحديد موقعك. فعّل الموقع وامنح التطبيق الإذن.'); }
    } else if (b.dataset.act === 'perm') {
      say('adhan-status', await notif.check());
      if (await notif.request()) say('adhan-status', 'الأذونات ممنوحة. سيعمل الأذان في وقته.');
      else say('adhan-status', 'الأذونات ناقصة. فعّل الإشعارات والمنبّهات الدقيقة من إعدادات الهاتف ثم أعد المحاولة.');
    } else if (b.dataset.act === 'test') {
      say('adhan-status', (await notif.test()) ? 'ستصلك إشعار الأذان بعد 5 ثوانٍ. أبقِ الهاتف مفتوحاً أو أغلق الشاشة.' : 'تعذر إرسال التجربة. تحقق من الأذونات.');
    }
  });

  render();
  return { render };
}
