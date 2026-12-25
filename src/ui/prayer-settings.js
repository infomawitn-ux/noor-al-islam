import { METHODS, alertFor } from '../lib/settings.js';
import { prayerName, ADHAN_PRAYERS, PRAYER_ORDER } from '../config.js';
import { t as tr } from '../lib/i18n.js';
import { showAdhanScreen } from './adhan-screen.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const opts = (list, cur) => list.map(([v, label]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`).join('');

// Everything about prayer times and alerts, kept out of the general settings.
// deps: { getSettings, setSetting, setOffset, setAlert, onChange, onBack, notif }
export function mountPrayerSettings(root, deps) {
  const { getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, onChange, onBack, notif } = deps;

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
      <div class="card"><h2>${tr('زوايا مخصصة للفجر والعشاء')}</h2>
        <label class="chk"><input type="checkbox" data-bool="customAngles"${s.customAngles ? ' checked' : ''} /> ${tr('استعمال زوايا خاصة بدل طريقة الحساب')}</label>
        <label class="adj"><span>${tr('زاوية الفجر')}</span><input type="number" inputmode="decimal" min="10" max="25" step="0.5" data-set="fajrAngle" value="${s.fajrAngle}" /></label>
        <label class="adj"><span>${tr('زاوية العشاء')}</span><input type="number" inputmode="decimal" min="10" max="25" step="0.5" data-set="ishaAngle" value="${s.ishaAngle}" /></label>
        <small>${tr('مثال: 18 و17 (رابطة العالم الإسلامي)، 19.5 و17.5 (تونس).')}</small>
      </div>
      <div class="card"><h2>${tr('أوقات ثابتة من مسجدك')}</h2>
        <small>${tr('اكتب وقتاً ليحلّ محل الوقت المحسوب. اتركه فارغاً لاستعمال الحساب.')}</small>
        ${PRAYER_ORDER.map((p) => `<label class="adj"><span>${prayerName(p)}</span><input type="time" data-fixed="${p}" value="${esc(s.fixedTimes[p] || '')}" /></label>`).join('')}
        <label class="adj"><span>${tr('صلاة الجمعة')}</span><input type="time" data-set="jumuahTime" value="${esc(s.jumuahTime)}" /></label>
        <button data-act="reset-fixed">${tr('مسح الأوقات الثابتة')}</button>
      </div>
      <div class="card"><h2>${tr('تعديل الدقائق لكل صلاة')}</h2>
        <small>${tr('اضبط الدقائق (من -30 إلى +30) إذا اختلف التوقيت عن مسجدك المحلي.')}</small>
        ${PRAYER_ORDER.map((p) => `<label class="adj"><span>${prayerName(p)}</span><input type="number" inputmode="numeric" min="-30" max="30" step="1" data-off="${p}" value="${s.offsets[p]}" /></label>`).join('')}
        <button data-act="reset-offsets">${tr('إعادة الضبط')}</button>
      </div>
      <div class="card"><h2>${tr('التنبيهات')}</h2>
        ${ADHAN_PRAYERS.map((p) => `<div class="pr-alert"><b>${prayerName(p)}</b>
          <label>${tr('التنبيه')} <select data-alert="${p}">${opts([['adhan', tr('أذان كامل')], ['soft', tr('صوت قصير')], ['vibrate', tr('اهتزاز فقط')], ['off', tr('إيقاف')]], alertFor(s, p))}</select></label>
          <label>${tr('تذكير قبلها')} <select data-preby="${p}">${opts([['', tr('الافتراضي')], [0, tr('بدون')], ...[5, 10, 15, 20, 30].map((n) => [n, tr('{n} دقيقة', { n })])], s.preBy[p] ?? '')}</select></label>
          <label>${tr('تذكير الإقامة بعدها')} <select data-iqama="${p}">${opts([[0, tr('بدون')], ...[10, 15, 20, 25, 30].map((n) => [n, tr('{n} دقيقة', { n })])], s.iqamaBy[p] || 0)}</select></label>
        </div>`).join('')}
        <div class="pr-alert"><b>${prayerName('Sunrise')}</b>
          <label>${tr('التنبيه')} <select data-alert="Sunrise">${opts([['soft', tr('صوت قصير')], ['vibrate', tr('اهتزاز فقط')], ['off', tr('إيقاف')]], s.alert.Sunrise === 'adhan' ? 'soft' : s.alert.Sunrise)}</select></label>
        </div>
        <label>${tr('تذكير قبل الصلاة (الافتراضي لكل الصلوات)')} <select data-set="preMinutes">${opts([[0, tr('بدون')], [5, tr('{n} دقيقة', { n: 5 })], [10, tr('{n} دقيقة', { n: 10 })], [15, tr('{n} دقيقة', { n: 15 })], [30, tr('{n} دقيقة', { n: 30 })]], s.preMinutes)}</select></label>
        <label class="chk"><input type="checkbox" data-bool="adhanOnSilent"${s.adhanOnSilent ? ' checked' : ''} /> ${tr('تشغيل الأذان حتى إذا كان الهاتف صامتاً')}</label>
        <label class="chk"><input type="checkbox" data-bool="adhanScreen"${s.adhanScreen ? ' checked' : ''} /> ${tr('عرض الأذان بملء الشاشة وفتح التطبيق')}</label>
        <small>${tr('عند وقت الأذان تضيء الشاشة وتظهر صفحة الصلاة فوق شاشة القفل. يلزم السماح للتطبيق بذلك.')}</small>
        ${notif?.screen ? `<button data-act="screen-perm">${tr('السماح بالعرض بملء الشاشة')}</button>` : ''}
        <button data-act="preview">${tr('تشغيل الأذان الآن (معاينة)')}</button>
        ${notif ? `<label>${tr('مهلة التجربة بالإشعار')} <select id="test-delay">${opts([[5, tr('{n} ثوانٍ', { n: 5 })], [30, tr('{n} ثانية', { n: 30 })], [60, tr('دقيقة واحدة')]], 5)}</select></label>` : ''}
        ${notif ? `<button data-act="adhan-check">${tr('فحص الأذان')}</button> <button data-act="perm">${tr('فحص الأذونات')}</button> <button data-act="test">${tr('تجربة الأذان بالإشعار')}</button>` : `<small>${tr('الأذان في الوقت يعمل في تطبيق أندرويد فقط.')}</small>`}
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
              <label class="chk"><input type="checkbox" data-bool="suhoorAlert"${s.suhoorAlert ? ' checked' : ''} /> ${tr('تنبيه وقت الإمساك (السحور)')}</label>
        <label class="chk"><input type="checkbox" data-bool="qiyamAlert"${s.qiyamAlert ? ' checked' : ''} /> ${tr('تنبيه الثلث الأخير من الليل (القيام)')}</label>
      </div>
      <div class="card"><h2>${tr('ساعات الهدوء')}</h2>
        <label class="chk"><input type="checkbox" data-quiet-bool="on"${s.quiet.on ? ' checked' : ''} /> ${tr('تحويل الأذان إلى اهتزاز فقط في هذه الفترة')}</label>
        <label class="adj"><span>${tr('من')}</span><input type="time" data-quiet="from" value="${esc(s.quiet.from)}" /></label>
        <label class="adj"><span>${tr('إلى')}</span><input type="time" data-quiet="to" value="${esc(s.quiet.to)}" /></label>
        <label class="chk"><input type="checkbox" data-quiet-bool="keepFajr"${s.quiet.keepFajr ? ' checked' : ''} /> ${tr('لا تُسكِت أذان الفجر')}</label>
      </div>
      <div class="card"><h2>${tr('الجدولة')}</h2>
        <label>${tr('جدولة التنبيهات مسبقاً لمدة')} <select data-set="scheduleDays">${opts([7, 14, 21].map((n) => [n, tr('{n} يوماً', { n })]), s.scheduleDays)}</select></label>
        <small>${tr('كلما زادت المدة قلّت الحاجة لفتح التطبيق، لكن يزيد عدد التنبيهات المحفوظة في الهاتف.')}</small>
        <button data-act="diagnose">${tr('فحص حساب الأوقات')}</button>
        <pre id="diag" class="diag" dir="ltr"></pre>
        <button data-act="reset-prayer">${tr('إعادة ضبط كل إعدادات الصلاة')}</button>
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
      if (['school', 'hijriAdjust', 'preMinutes', 'imsakMinutes', 'scheduleDays'].includes(key)) v = Number(v);
      else if (['fajrAngle', 'ishaAngle'].includes(key)) v = Math.max(10, Math.min(25, Number(v) || (key === 'fajrAngle' ? 18 : 17)));
      else if (key === 'method' && v !== 'auto') v = Number(v);
      else if (key === 'highLat' && v !== 'auto') v = Number(v);
      setSetting(key, v);
      onChange(key);
    } else if (el.dataset.off) {
      setOffset(el.dataset.off, el.value);
      el.value = getSettings().offsets[el.dataset.off];
      onChange('offsets');
    } else if (el.dataset.fixed) {
      setMapEntry('fixedTimes', el.dataset.fixed, el.value);
      onChange('fixedTimes');
    } else if (el.dataset.preby !== undefined) {
      setMapEntry('preBy', el.dataset.preby, el.value === '' ? '' : Number(el.value));
      onChange('preBy');
    } else if (el.dataset.iqama !== undefined) {
      setMapEntry('iqamaBy', el.dataset.iqama, Number(el.value) || '');
      onChange('iqamaBy');
    } else if (el.dataset.quiet) {
      setQuiet({ [el.dataset.quiet]: el.value });
      onChange('quiet');
    } else if (el.dataset.quietBool) {
      setQuiet({ [el.dataset.quietBool]: el.checked });
      onChange('quiet');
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
    } else if (act === 'reset-fixed') {
      setSetting('fixedTimes', {}); setSetting('jumuahTime', '');
      render();
      onChange('fixedTimes');
    } else if (act === 'diagnose') {
      const out = root.querySelector('#diag');
      out.textContent = '...';
      try { out.textContent = await (deps.diagnose ? deps.diagnose() : 'not available'); } catch (err) { out.textContent = 'error: ' + (err?.message || err); }
    } else if (act === 'reset-prayer') {
      resetPrayerSettings();
      render();
      onChange('resetPrayer');
    } else if (act === 'screen-perm') {
      const ok = await notif.screen.status();
      if (ok) say(tr('العرض بملء الشاشة مسموح. اقفل الشاشة ثم اضغط «تجربة الأذان» لترى النتيجة.'));
      else { say(tr('افتح الصفحة التالية وفعّل «إظهار بملء الشاشة» للتطبيق، ثم ارجع.')); notif.screen.open(); }
    } else if (act === 'perm') {
      say(await notif.check());
      if (await notif.request()) say(tr('الأذونات ممنوحة. سيعمل الأذان في وقته.'));
      else say(tr('الأذونات ناقصة. فعّل الإشعارات والمنبّهات الدقيقة من إعدادات الهاتف ثم أعد المحاولة.'));
    } else if (act === 'preview') {
      say(tr('جارٍ تشغيل المعاينة…'));
      // on the phone the preview is the real player and page, so it behaves like a real prayer time
      try { if (notif?.preview) await notif.preview(); else showAdhanScreen('Fajr', { play: true }); say(''); } catch (err) { say(tr('تعذر عرض المعاينة: {e}', { e: err?.message || 'error' })); }
    } else if (act === 'adhan-check') {
      deps.openCheck?.();
    } else if (act === 'test') {
      const sec = Number(root.querySelector('#test-delay')?.value) || 5;
      say((await notif.test(sec)) ? tr('سيصلك إشعار الأذان خلال المهلة التي اخترتها. اقفل الهاتف الآن. إن لم تسمع الأذان: ارفع صوت الإشعارات، وأوقف وضع عدم الإزعاج، وتأكد أن صوت قناة «الأذان» غير مكتوم في إعدادات إشعارات التطبيق.') : tr('تعذر إرسال التجربة. تحقق من الأذونات.'));
    }
  });

  render();
  return { render };
}
