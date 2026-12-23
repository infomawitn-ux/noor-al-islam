import { t } from '../lib/i18n.js';
import { CATEGORIES } from '../lib/places.js';
import { formatDistance, directionsUrl } from '../lib/geo.js';
import { getSettings } from '../lib/settings.js';
import { openState, alwaysOpen, dutySearch } from '../lib/hours.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : null);

// deps: { getLocation, fetchPlaces, countryFromLocation, emergencyFor, placeName(lat, lon, lang), now() }
export function mountGuide(root, deps) {
  let loc = null;
  const st = getSettings();
  let category = CATEGORIES.some((c) => c.id === st.guideCat) ? st.guideCat : 'mosque';
  let radius = st.guideRadius;
  let onlyOpen = false;
  let found = [];
  let dutyUrl = '';

  root.innerHTML = `
    ${st.guideEmergency ? `<div class="card emergency" id="emergency">${t('جارٍ تحديد بلدك…')}</div>` : ''}
    <div class="card">
      <label>${t('ماذا تبحث عنه؟')}
        <select id="cat">${CATEGORIES.map((c) => `<option value="${c.id}"${c.id === category ? ' selected' : ''}>${esc(t(c.name))}</option>`).join('')}</select></label>
      <label>${t('المسافة')}
        <select id="radius">${[[1000, 1], [3000, 3], [5000, 5], [10000, 10], [20000, 20]].map(([m, k]) => `<option value="${m}"${m === radius ? ' selected' : ''}>${k} ${t('كم')}</option>`).join('')}</select></label>
      <button data-act="guide-settings">⚙ ${t('إعدادات الدليل')}</button>
    </div>
    <div id="pharm"></div>
    <div id="places" role="status"></div>`;
  const el = (id) => root.querySelector('#' + id);

  async function showEmergency() {
    const box = el('emergency');
    if (!box) return;
    const c = await deps.countryFromLocation(loc.lat, loc.lon);
    const n = deps.emergencyFor(c?.code);
    const tel = (v) => `<a href="tel:${esc(v)}">${esc(v)}</a>`;
    box.innerHTML = `<b>${t('أرقام الطوارئ')}${c ? ' — ' + esc(c.name) : ''}</b>
      <div class="emg-row"><span>${t('الشرطة / النجدة')}</span>${tel(n.police)}</div>
      <div class="emg-row"><span>${t('الإسعاف')}</span>${tel(n.ambulance)}</div>
      <div class="emg-row"><span>${t('الإطفاء / الحماية المدنية')}</span>${tel(n.fire)}</div>
      ${n.fallback ? `<small>${t('لم نجد أرقام هذا البلد، الرقم 112 يعمل في كثير من الدول. تحقق من الرقم المحلي.')}</small>` : `<small>${t('تحقق من الرقم عند السفر، فقد يتغير.')}</small>`}`;
  }

  // Opening hours are local to the place; if the phone's clock belongs to another part of the world we cannot tell.
  function stateOf(p) {
    const now = deps.now?.() || new Date();
    if (Math.abs(-now.getTimezoneOffset() / 60 - loc.lon / 15) > 3.5) return 'unknown';
    return openState(p.hours, now);
  }

  function renderPharmacyBar() {
    const bar = el('pharm');
    if (category !== 'pharmacy' || !loc) { bar.innerHTML = ''; return; }
    bar.innerHTML = `<div class="card pharm">
      <div class="pharm-btns"><button data-act="open-now" aria-pressed="${onlyOpen}">${t('المفتوحة الآن')}</button>
      ${dutyUrl ? `<a class="duty" href="${esc(dutyUrl)}" target="_blank" rel="noopener">${t('صيدلية المناوبة')}</a>` : ''}</div>
      <small>${t('الأوقات من خريطة OpenStreetMap وقد لا تراعي العطل الرسمية. اتصل قبل الذهاب. المناوبة تفتح بحثاً في الإنترنت.')}</small></div>`;
  }

  // The duty rota is published locally, so send the user to a search in the words of the country.
  async function findDuty() {
    if (dutyUrl) return;
    const c = await deps.countryFromLocation(loc.lat, loc.lon).catch(() => null);
    const { lang } = dutySearch(c?.code, '');
    const place = await Promise.resolve(deps.placeName?.(loc.lat, loc.lon, lang)).catch(() => '');
    const city = String(place || '').split('\u060C')[0];
    dutyUrl = dutySearch(c?.code, city || c?.name || '').url;
    renderPharmacyBar();
  }

  function renderList() {
    const box = el('places');
    const pharmacy = category === 'pharmacy';
    let list = found;
    if (pharmacy) {
      list = list.map((p) => ({ ...p, state: stateOf(p), always: alwaysOpen(p.hours) }));
      if (onlyOpen) {
        const rank = (p) => (p.state === 'open' ? (p.always ? 0 : 1) : 2);
        list = list.filter((p) => p.state !== 'closed').sort((a, b) => rank(a) - rank(b));
      }
    }
    if (!list.length) { box.innerHTML = `<div class="card">${t('لا نتائج في هذه المنطقة. جرّب مسافة أكبر.')}</div>`; return; }
    const badge = (p) => (!pharmacy ? '' : `<span class="badge ${p.state}">${p.state === 'open' ? (p.always ? t('مفتوحة 24 ساعة') : t('مفتوحة')) : p.state === 'closed' ? t('مغلقة') : t('الأوقات غير معروفة')}</span>`);
    const none = pharmacy && onlyOpen && !list.some((p) => p.state === 'open');
    box.innerHTML = `<div class="card">${none ? `<p class="none-open">${t('لا توجد الآن صيدلية معروف أنها مفتوحة. استعمل زر صيدلية المناوبة.')}</p>` : ''}${list.slice(0, st.guideMax).map((p) => {
      const site = p.website && safeUrl(p.website);
      return `<div class="place">
        <div><b>${esc(p.name)}</b> <small>${formatDistance(p.distanceM)}</small> ${badge(p)}</div>
        ${p.hours ? `<small dir="ltr">${esc(p.hours)}</small>` : ''}
        <div class="place-actions">
          <a href="${directionsUrl(p.lat, p.lon)}" target="_blank" rel="noopener">${t('الاتجاهات')}</a>
          ${p.phone ? `<a href="tel:${esc(p.phone)}">${t('اتصال')}</a>` : ''}
          ${site ? `<a href="${esc(site)}" target="_blank" rel="noopener">${t('الموقع الإلكتروني')}</a>` : ''}
        </div></div>`;
    }).join('')}</div>`;
  }

  async function showPlaces() {
    const box = el('places');
    const asked = category;
    renderPharmacyBar();
    if (category === 'pharmacy') findDuty();
    box.innerHTML = `<div class="card">${t('جارٍ البحث…')}</div>`;
    try {
      let list = await deps.fetchPlaces(category, loc.lat, loc.lon, radius);
      if (st.guideOnlyPhone) list = list.filter((p) => p.phone);
      if (st.guideOnlyHours) list = list.filter((p) => p.hours);
      if (st.guideSort === 'name') list = [...list].sort((a, b) => String(a.name).localeCompare(String(b.name)));
      if (asked !== category) return;
      found = list;
      renderList();
    } catch (e) {
      box.innerHTML = `<div class="card">${esc(e.message)}</div>`;
    }
  }

  root.addEventListener('click', (e) => {
    if (!e.target.closest('[data-act="open-now"]')) return;
    onlyOpen = !onlyOpen;
    renderPharmacyBar();
    renderList();
  });

  root.addEventListener('change', (e) => {
    if (e.target.id === 'cat') { category = e.target.value; showPlaces(); }
    if (e.target.id === 'radius') { radius = Number(e.target.value); showPlaces(); }
  });

  (async () => {
    try { loc = await deps.getLocation(); }
    catch { const m = t('تعذر تحديد موقعك. اختر مدينتك من تبويب الصلاة أولاً.'); (el('emergency') || el('places')).textContent = m; return; }
    showEmergency();
    showPlaces();
  })();
}
