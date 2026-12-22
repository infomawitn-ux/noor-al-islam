import { METHODS, alertFor } from '../lib/settings.js';
import { prayerName, ADHAN_PRAYERS, PRAYER_ORDER } from '../config.js';
import { t as tr } from '../lib/i18n.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const opts = (list, cur) => list.map(([v, label]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`).join('');

// Everything about prayer times and alerts, kept out of the general settings.
// deps: { getSettings, setSetting, setOffset, setAlert, onChange, onBack, notif }
export function mountPrayerSettings(root, deps) {
  const { getSettings, setSetting, setOffset, setAlert, onChange, onBack, notif } = deps;

  function render() {
    const s = getSettings();
    root.innerHTML = `
      <div class="card"><button data-act="back">‹ ${tr('رجوع')}</button> <b>${tr('إعدادات الصلاة')}</b></div>
      <div class="card"><h2>${tr('حساب الأوقات')}</h2>
        <label>${tr('طريقة الحساب')} <select data-set="method">${opts(METHODS.map((m) => [m.id, tr(m.name)]), s.method)}</select></label>
        <label>${tr('المذهب في العصر')} <select data-set="school">${opts([[0, tr('الجمهور (الشافعي والمالكي والحنبلي)')], [1, tr('الحنفي')]], s.school)}</select></label>
        <label>${tr('قاعدة المناطق القريبة من القطبين')} <select data-set="highLat">${opts([['auto', tr('تلقائي')], [1, tr('منتصف الليل')], [2, tr('سُبع الليل')], [3, tr('حسب الزاوية')]], s.highLat)}</select></label>
        <label>${tr('تعديل التاريخ الهجري')} <select data-set="hijriAdjust">${opts([[-2, tr('يومان أقل')], [-1, tr('يوم أقل')], [0, tr('بلا تعديل')], [1, tr('يوم أكثر')], [2, tr('يومان أكثر')]], s.hijriAdjust)}</select></label>
      </div>
      <div class="card"><h2>${tr('تعديل الدقائق لكل صلاة')}</h2>
        <small>${tr('اضبط الدقائق (من -30 إلى +30) إذا اختلف التوقيت عن مسجدك المحلي.')}</small>
        ${PRAYER_ORDER.map((p) => `<label class="adj"><span>${prayerName(p)}</span><input type="number" inputmode="numeric" min="-30" max="30" step="1" data-off="${p}" value="${s.offsets[p]}" /></label>`).join('')}
        <button data-act="reset-offsets">${tr('إعادة الضبط')}</button>
      </div>
      <div class="card"><h2>${tr('التنبيهات')}</h2>
        ${ADHAN_PRAYERS.map((p) => `<label class="adj"><span>${prayerName(p)}</span><select data-alert="${p}">${opts([['adhan', tr('أذان كامل')], ['soft', tr('صوت قصير')], ['vibrate', tr('اهتزاز فقط')], ['off', tr('إيقاف')]], alertFor(s, p))}</select></label>`).join('')}
        <label>${tr('تنبيه قبل الصلاة')} <select data-set="preMinutes">${opts([[0, tr('بدون')], [5, tr('{n} دقيقة', { n: 5 })], [10, tr('{n} دقيقة', { n: 10 })], [15, tr('{n} دقيقة', { n: 15 })], [30, tr('{n} دقيقة', { n: 30 })]], s.preMinutes)}</select></label>
        ${notif ? `<button data-act="perm">${tr('فحص الأذونات')}</button> <button data-act="test">${tr('تجربة الأذان بعد 5 ثوانٍ')}</button>` : `<small>${tr('الأذان في الوقت يعمل في تطبيق أندرويد فقط.')}</small>`}
        ${notif ? `<p class="hint"><small>${tr('إن لم يرنّ الأذان في وقته: افتح إعدادات الهاتف ← البطارية ← حدود استخدام الخلفية، وأخرج التطبيق من «التطبيقات النائمة» واجعله «غير مقيّد». التنبيهات تُجدول لأسبوعين قادمين، فافتح التطبيق مرة كل أسبوع على الأقل.')}</small></p>` : ''}
        <div class="status" id="adhan-status" role="status"></div>
      </div>
      <div class="card"><h2>${tr('العدّ التنازلي والتاريخ')}</h2>
        <label class="chk"><input type="checkbox" data-bool="showSeconds"${s.showSeconds ? ' checked' : ''} /> ${tr('إظهار الثواني في العدّ التنازلي')}</label>
        <label>${tr('عرض التاريخ')} <select data-set="dateMode">${opts([['both', tr('هجري وميلادي')], ['hijri', tr('هجري فقط')], ['greg', tr('ميلادي فقط')]], s.dateMode)}</select></label>
      </div>
      <div class="card"><h2>${tr('الصيام والليل')}</h2>
        <label class="chk"><input type="checkbox" data-bool="showNight"${s.showNight ? ' checked' : ''} /> ${tr('إظهار الإمساك ومنتصف الليل والثلث الأخير')}</label>
        <label>${tr('الإمساك قبل الفجر بـ')} <select data-set="imsakMinutes">${opts([0, 5, 10, 15, 20].map((n) => [n, tr('{n} دقيقة', { n })]), s.imsakMinutes)}</select></label>
      </div>
      <div class="card"><h2>${tr('عرض الأوقات')}</h2>
        <label class="chk"><input type="checkbox" data-bool="showSunrise"${s.showSunrise ? ' checked' : ''} /> ${tr('إظهار وقت الشروق')}</label>
        <label>${tr('صيغة الوقت')} <select data-set="timeFormat">${opts([['24', tr('24 ساعة')], ['12', tr('12 ساعة (ص / م)')]], s.timeFormat)}</select></label>
      </div>`;
  }

  const say = (msg) => { const el = root.querySelector('#adhan-status'); if (el) el.textContent = msg || ''; };

  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.set) {
      const key = el.dataset.set;
      let v = el.value;
      if (['school', 'hijriAdjust', 'preMinutes', 'imsakMinutes'].includes(key)) v = Number(v);
      else if (key === 'method' && v !== 'auto') v = Number(v);
      else if (key === 'highLat' && v !== 'auto') v = Number(v);
      setSetting(key, v);
      onChange(key);
    } else if (el.dataset.off) {
      setOffset(el.dataset.off, el.value);
      el.value = getSettings().offsets[el.dataset.off];
      onChange('offsets');
    } else if (el.dataset.alert) {
      setAlert(el.dataset.alert, el.value);
      onChange('alert');
    } else if (el.dataset.bool) {
      setSetting(el.dataset.bool, el.checked);
      onChange(el.dataset.bool);
    }
  });

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'back') onBack?.();
    else if (act === 'reset-offsets') {
      PRAYER_ORDER.forEach((p) => setOffset(p, 0));
      render();
      onChange('offsets');
    } else if (act === 'perm') {
      say(await notif.check());
      if (await notif.request()) say(tr('الأذونات ممنوحة. سيعمل الأذان في وقته.'));
      else say(tr('الأذونات ناقصة. فعّل الإشعارات والمنبّهات الدقيقة من إعدادات الهاتف ثم أعد المحاولة.'));
    } else if (act === 'test') {
      say((await notif.test()) ? tr('ستصلك إشعار الأذان بعد 5 ثوانٍ. إن لم تسمع الأذان: ارفع صوت الإشعارات، وأوقف وضع عدم الإزعاج، وتأكد أن صوت قناة «الأذان» غير مكتوم في إعدادات إشعارات التطبيق.') : tr('تعذر إرسال التجربة. تحقق من الأذونات.'));
    }
  });

  render();
  return { render };
}
