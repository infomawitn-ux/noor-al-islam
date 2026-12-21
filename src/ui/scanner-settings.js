import { ALLERGEN_KEYS } from '../lib/health.js';
import { getHistory, clearHistory } from '../lib/scanhistory.js';
import { t as tr } from '../lib/i18n.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BOOLS = [
  ['scanHalal', 'إظهار تقدير الحلال'], ['scanHealth', 'إظهار الإيجابيات والسلبيات والنصيحة'],
  ['scanIngredients', 'إظهار قائمة المكونات'], ['scanImage', 'إظهار صورة المنتج'],
];

// deps: { getSettings, setSetting, onChange, onBack, cameraAvailable }
export function mountScannerSettings(root, deps) {
  const { getSettings, setSetting, onChange, onBack } = deps;
  const chk = (key, label, s) => `<label class="chk"><input type="checkbox" data-bool="${key}"${s[key] ? ' checked' : ''} /> ${tr(label)}</label>`;

  function render() {
    const s = getSettings();
    root.innerHTML = `
      <div class="card"><button data-act="back">‹ ${tr('رجوع')}</button> <b>${tr('إعدادات المنتجات')}</b></div>
      <div class="card"><h2>${tr('ما يظهر بعد البحث')}</h2>${BOOLS.map(([k, l]) => chk(k, l, s)).join('')}</div>
      <div class="card"><h2>${tr('مسببات الحساسية عندي')}</h2>
        <small>${tr('سنحذّرك بوضوح إذا احتوى المنتج على أي منها.')}</small>
        ${ALLERGEN_KEYS.map(([k, ar]) => `<label class="chk"><input type="checkbox" data-allergen="${esc(k)}"${s.scanAllergens.includes(k) ? ' checked' : ''} /> ${esc(tr(ar))}</label>`).join('')}
      </div>
      <div class="card"><h2>${tr('الكاميرا والسجل')}</h2>
        ${deps.cameraAvailable === false ? '' : chk('scanAutoCamera', 'تشغيل الكاميرا تلقائياً عند فتح التبويب', s)}
        ${chk('scanHistory', 'حفظ سجل المنتجات التي بحثت عنها', s)}
        <div>${tr('عدد المنتجات المحفوظة')}: <b id="hist-count">${getHistory().length}</b></div>
        <button data-act="clear-history">${tr('حذف السجل')}</button>
      </div>`;
  }

  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.bool) {
      setSetting(el.dataset.bool, el.checked);
      onChange(el.dataset.bool);
    } else if (el.dataset.allergen) {
      const cur = new Set(getSettings().scanAllergens);
      if (el.checked) cur.add(el.dataset.allergen); else cur.delete(el.dataset.allergen);
      setSetting('scanAllergens', [...cur]);
      onChange('scanAllergens');
    }
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    if (b.dataset.act === 'back') onBack?.();
    else if (b.dataset.act === 'clear-history') { clearHistory(); render(); onChange('scanHistoryCleared'); }
  });

  render();
  return { render };
}
