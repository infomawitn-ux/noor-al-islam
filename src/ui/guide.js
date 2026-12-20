import { t } from '../lib/i18n.js';
import { CATEGORIES } from '../lib/places.js';
import { formatDistance, directionsUrl } from '../lib/geo.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : null);

// deps: { getLocation, fetchPlaces, countryFromLocation, emergencyFor }
export function mountGuide(root, deps) {
  let loc = null;
  let category = 'mosque';
  let radius = 3000;

  root.innerHTML = `
    <div class="card emergency" id="emergency">${t('جارٍ تحديد بلدك…')}</div>
    <div class="card">
      <label>${t('ماذا تبحث عنه؟')}
        <select id="cat">${CATEGORIES.map((c) => `<option value="${c.id}">${esc(t(c.name))}</option>`).join('')}</select></label>
      <label>${t('المسافة')}
        <select id="radius">${[[1000, 1], [3000, 3], [5000, 5], [10000, 10]].map(([m, k]) => `<option value="${m}"${m === 3000 ? ' selected' : ''}>${k} ${t('كم')}</option>`).join('')}</select></label>
    </div>
    <div id="places" role="status"></div>`;
  const el = (id) => root.querySelector('#' + id);

  async function showEmergency() {
    const box = el('emergency');
    const c = await deps.countryFromLocation(loc.lat, loc.lon);
    const n = deps.emergencyFor(c?.code);
    const tel = (v) => `<a href="tel:${esc(v)}">${esc(v)}</a>`;
    box.innerHTML = `<b>${t('أرقام الطوارئ')}${c ? ' — ' + esc(c.name) : ''}</b>
      <div class="emg-row"><span>${t('الشرطة / النجدة')}</span>${tel(n.police)}</div>
      <div class="emg-row"><span>${t('الإسعاف')}</span>${tel(n.ambulance)}</div>
      <div class="emg-row"><span>${t('الإطفاء / الحماية المدنية')}</span>${tel(n.fire)}</div>
      ${n.fallback ? `<small>${t('لم نجد أرقام هذا البلد، الرقم 112 يعمل في كثير من الدول. تحقق من الرقم المحلي.')}</small>` : `<small>${t('تحقق من الرقم عند السفر، فقد يتغير.')}</small>`}`;
  }

  async function showPlaces() {
    const box = el('places');
    box.innerHTML = `<div class="card">${t('جارٍ البحث…')}</div>`;
    try {
      const list = await deps.fetchPlaces(category, loc.lat, loc.lon, radius);
      if (!list.length) { box.innerHTML = `<div class="card">${t('لا نتائج في هذه المنطقة. جرّب مسافة أكبر.')}</div>`; return; }
      box.innerHTML = `<div class="card">${list.slice(0, 40).map((p) => {
        const site = p.website && safeUrl(p.website);
        return `<div class="place">
          <div><b>${esc(p.name)}</b> <small>${formatDistance(p.distanceM)}</small></div>
          ${p.hours ? `<small>${esc(p.hours)}</small>` : ''}
          <div class="place-actions">
            <a href="${directionsUrl(p.lat, p.lon)}" target="_blank" rel="noopener">${t('الاتجاهات')}</a>
            ${p.phone ? `<a href="tel:${esc(p.phone)}">${t('اتصال')}</a>` : ''}
            ${site ? `<a href="${esc(site)}" target="_blank" rel="noopener">${t('الموقع الإلكتروني')}</a>` : ''}
          </div></div>`;
      }).join('')}</div>`;
    } catch (e) {
      box.innerHTML = `<div class="card">${esc(e.message)}</div>`;
    }
  }

  root.addEventListener('change', (e) => {
    if (e.target.id === 'cat') { category = e.target.value; showPlaces(); }
    if (e.target.id === 'radius') { radius = Number(e.target.value); showPlaces(); }
  });

  (async () => {
    try { loc = await deps.getLocation(); }
    catch { el('emergency').textContent = t('تعذر تحديد موقعك. اختر مدينتك من تبويب الصلاة أولاً.'); return; }
    showEmergency();
    showPlaces();
  })();
}
