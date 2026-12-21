import { CATEGORIES } from '../lib/places.js';
import { t as tr } from '../lib/i18n.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const opts = (list, cur) => list.map(([v, label]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`).join('');
const NUMERIC = ['guideRadius', 'guideMax'];

// deps: { getSettings, setSetting, onChange, onBack }
export function mountGuideSettings(root, deps) {
  const { getSettings, setSetting, onChange, onBack } = deps;

  function render() {
    const s = getSettings();
    root.innerHTML = `
      <div class="card"><button data-act="back">‹ ${tr('رجوع')}</button> <b>${tr('إعدادات الدليل')}</b></div>
      <div class="card"><h2>${tr('البحث')}</h2>
        <label>${tr('الفئة الافتراضية')} <select data-set="guideCat">${opts(CATEGORIES.map((c) => [c.id, tr(c.name)]), s.guideCat)}</select></label>
        <label>${tr('المسافة')} <select data-set="guideRadius">${opts([[1000, '1'], [3000, '3'], [5000, '5'], [10000, '10'], [20000, '20']].map(([m, k]) => [m, `${k} ${tr('كم')}`]), s.guideRadius)}</select></label>
        <label>${tr('أقصى عدد للنتائج')} <select data-set="guideMax">${opts([[10, '10'], [20, '20'], [40, '40'], [80, '80']], s.guideMax)}</select></label>
      </div>
      <div class="card"><h2>${tr('النتائج')}</h2>
        <label>${tr('ترتيب النتائج')} <select data-set="guideSort">${opts([['distance', tr('الأقرب أولاً')], ['name', tr('حسب الاسم')]], s.guideSort)}</select></label>
        <label class="chk"><input type="checkbox" data-bool="guideOnlyPhone"${s.guideOnlyPhone ? ' checked' : ''} /> ${tr('إظهار الأماكن التي لها رقم هاتف فقط')}</label>
        <label class="chk"><input type="checkbox" data-bool="guideOnlyHours"${s.guideOnlyHours ? ' checked' : ''} /> ${tr('إظهار الأماكن التي لها ساعات عمل فقط')}</label>
      </div>
      <div class="card"><h2>${tr('الطوارئ')}</h2>
        <label class="chk"><input type="checkbox" data-bool="guideEmergency"${s.guideEmergency ? ' checked' : ''} /> ${tr('إظهار أرقام الطوارئ في أعلى الدليل')}</label>
      </div>`;
  }

  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.set) {
      const key = el.dataset.set;
      setSetting(key, NUMERIC.includes(key) ? Number(el.value) : el.value);
      onChange(key);
    } else if (el.dataset.bool) {
      setSetting(el.dataset.bool, el.checked);
      onChange(el.dataset.bool);
    }
  });
  root.addEventListener('click', (e) => { if (e.target.closest('button[data-act=back]')) onBack?.(); });

  render();
  return { render };
}
