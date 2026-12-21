import { CATEGORIES } from '../lib/places.js';
import { t as tr } from '../lib/i18n.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const opts = (list, cur) => list.map(([v, label]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`).join('');
const NUMERIC = ['mapZoom', 'mapRadius', 'mapMaxPlaces'];

// deps: { getSettings, setSetting, onChange, onBack }
export function mountMapSettings(root, deps) {
  const { getSettings, setSetting, onChange, onBack } = deps;

  function render() {
    const s = getSettings();
    root.innerHTML = `
      <div class="card"><button data-act="back">‹ ${tr('رجوع')}</button> <b>${tr('إعدادات الخريطة')}</b></div>
      <div class="card"><h2>${tr('العرض الافتراضي')}</h2>
        <label>${tr('نوع الخريطة')} <select data-set="mapBase">${opts([['osm', tr('خريطة')], ['sat', tr('أقمار صناعية (NASA)')]], s.mapBase)}</select></label>
        <label>${tr('مستوى التقريب عند الفتح')} <select data-set="mapZoom">${opts([[9, tr('واسع')], [11, tr('متوسط')], [13, tr('قريب')]], s.mapZoom)}</select></label>
        <label class="chk"><input type="checkbox" data-bool="mapRadar"${s.mapRadar ? ' checked' : ''} /> ${tr('إظهار رادار الأمطار تلقائياً')}</label>
        <label class="chk"><input type="checkbox" data-bool="mapSea"${s.mapSea ? ' checked' : ''} /> ${tr('إظهار الخريطة البحرية تلقائياً')}</label>
      </div>
      <div class="card"><h2>${tr('الأماكن')}</h2>
        <label>${tr('الفئة الافتراضية') } <select data-set="mapCat">${opts([['', tr('— بدون —')], ...CATEGORIES.map((c) => [c.id, tr(c.name)])], s.mapCat)}</select></label>
        <label>${tr('نطاق البحث')} <select data-set="mapRadius">${opts([[2000, '2 km'], [4000, '4 km'], [8000, '8 km'], [15000, '15 km']], s.mapRadius)}</select></label>
        <label>${tr('أقصى عدد للنتائج')} <select data-set="mapMaxPlaces">${opts([[20, '20'], [60, '60'], [120, '120']], s.mapMaxPlaces)}</select></label>
      </div>
      <div class="card"><h2>${tr('الطقس على الخريطة')}</h2>
        <label class="chk"><input type="checkbox" data-bool="mapClickWeather"${s.mapClickWeather ? ' checked' : ''} /> ${tr('عرض الطقس عند الضغط على نقطة')}</label>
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
