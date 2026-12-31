import { cleanBarcode } from '../lib/product.js';
import { assessHalal, HALAL_TEXT } from '../lib/halal.js';
import { assessHealth, allergenKeys, ALLERGEN_KEYS } from '../lib/health.js';
import { getSettings } from '../lib/settings.js';
import { getHistory, addHistory } from '../lib/scanhistory.js';
import { t } from '../lib/i18n.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const li = (a) => a.map((x) => `<li>${esc(x)}</li>`).join('');

// deps: { fetchProduct(code), startCamera?(videoEl, onCode) -> stop() }
export function mountScanner(root, deps) {
  let stopCam = null;
  const st = getSettings();
  const hist = st.scanHistory ? getHistory() : [];
  root.innerHTML = `
    <form class="card search" data-form="scan">
      <input name="code" inputmode="numeric" placeholder="${t('رقم الباركود (EAN)…')}" />
      <button>${t('بحث')}</button>
      <button type="button" data-act="scan-settings">⚙ ${t('إعدادات المنتجات')}</button>
    </form>
    ${deps.startCamera ? `<div class="card"><button data-act="camera">${t('مسح الباركود بالكاميرا')}</button><video class="cam" playsinline muted hidden></video></div>` : ''}
    <div id="scan-out" role="status"></div>
    ${hist.length ? `<div class="card" id="scan-history"><b>${t('آخر ما بحثت عنه')}</b>${hist.map((h) => `<button class="surah-row" data-act="again" data-code="${esc(h.barcode)}"><span>${esc(h.name)}</span><small>${esc(h.brand)}</small></button>`).join('')}</div>` : ''}`;
  const out = root.querySelector('#scan-out');

  async function lookup(raw) {
    const code = cleanBarcode(raw);
    if (!code) { out.innerHTML = `<div class="card">${t('رقم الباركود غير صحيح (8 إلى 14 رقماً).')}</div>`; return; }
    out.innerHTML = `<div class="card">${t('جارٍ البحث…')}</div>`;
    try {
      const p = await deps.fetchProduct(code);
      if (!p) { out.innerHTML = `<div class="card">${t('هذا المنتج غير موجود في قاعدة Open Food Facts بعد.')}</div>`; return; }
      show(p);
    } catch (e) { out.innerHTML = `<div class="card">${esc(e.message)}</div>`; }
  }

  function show(p) {
    const h = assessHalal(p);
    const hl = assessHealth(p);
    if (st.scanHistory) addHistory(p, h.level);
    const mine = allergenKeys(p).filter((k) => st.scanAllergens.includes(k));
    const warn = mine.length ? `<div class="card halal-haram"><b>⚠ ${t('تحذير: يحتوي على مسبب حساسية اخترته')}</b><ul>${li(mine.map((k) => t(Object.fromEntries(ALLERGEN_KEYS)[k] || k)))}</ul></div>` : '';
    const img = st.scanImage && p.image && /^https:\/\//.test(p.image) ? `<img class="prod-img" src="${esc(p.image)}" alt="" />` : '';
    out.innerHTML = `
      ${warn}
      <div class="card">${img}<b>${esc(p.name)}</b> <small>${esc(p.brand)} ${esc(p.quantity)}</small></div>
      ${st.scanHalal ? `<div class="card halal-${h.level}">
        <small>${t('الحلال')}</small><div><b>${t(HALAL_TEXT[h.level])}</b></div>
        ${h.halalLabel ? `<div>${t('على العبوة علامة «حلال» (حسب المسجَّل في القاعدة)')}</div>` : ''}
        ${h.reasons.length ? `<ul>${li(h.reasons)}</ul>` : ''}
        <small>${t('تقدير آلي من قائمة المكونات المسجَّلة فقط وقد يكون ناقصاً أو خاطئاً. للتأكد ابحث عن ختم جهة حلال موثوقة أو اسأل أهل العلم.')}</small>
      </div>
      ${h.insects.length
        ? `<div class="card halal-insect"><b>🪲 ${t('تنبيه: يحتوي على مكوّن من الحشرات')}</b><ul>${li(h.insects)}</ul></div>`
        : h.readable ? `<div class="card"><small>${t('لم يُذكر أي مكوّن من الحشرات في قائمة المكونات.')}</small></div>` : ''}` : ''}
      ${st.scanHealth ? `<div class="card">
        ${hl.pros.length ? `<b>${t('الإيجابيات')}</b><ul>${li(hl.pros)}</ul>` : ''}
        ${hl.cons.length ? `<b>${t('السلبيات')}</b><ul>${li(hl.cons)}</ul>` : ''}
        ${hl.allergens.length ? `<b>${t('مسببات الحساسية')}</b><ul>${li(hl.allergens)}</ul>` : ''}
        <b>${t('نصيحة')}</b><ul>${li(hl.advice)}</ul>
      </div>` : ''}
      ${st.scanIngredients && p.ingredientsText ? `<div class="card"><b>${t('المكونات')}</b><p dir="auto">${esc(p.ingredientsText)}</p></div>` : ''}`;
  }

  root.addEventListener('submit', (e) => {
    if (e.target.dataset.form !== 'scan') return;
    e.preventDefault();
    lookup(e.target.querySelector('input[name=code]').value);
  });
  root.addEventListener('click', async (e) => {
    const again = e.target.closest('[data-act=again]');
    if (again) { root.querySelector('input[name=code]').value = again.dataset.code; lookup(again.dataset.code); return; }
    if (e.target.dataset.act !== 'camera') return;
    const video = root.querySelector('video');
    if (stopCam) { stopCam(); stopCam = null; video.hidden = true; return; }
    video.hidden = false;
    try {
      stopCam = await deps.startCamera(video, (code) => {
        if (stopCam) { stopCam(); stopCam = null; video.hidden = true; }
        root.querySelector('input[name=code]').value = code;
        lookup(code);
      });
    } catch { video.hidden = true; out.innerHTML = `<div class="card">${t('تعذر تشغيل الكاميرا. اسمح بالوصول إلى الكاميرا أو اكتب الرقم يدوياً.')}</div>`; }
  });
  if (st.scanAutoCamera && deps.startCamera) root.querySelector('[data-act=camera]')?.click();
  return { stop: () => stopCam?.() };
}
