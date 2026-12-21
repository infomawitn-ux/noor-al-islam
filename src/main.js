import './styles.css';
import { renderHome, startCountdown } from './ui/home.js';
import { getLocation, saveLocation, searchCity, LocationUnavailable } from './lib/location.js';
import { fetchDay } from './lib/prayer.js';
import { fetchWeather } from './lib/weather.js';
import { cacheGetStale, cacheSet } from './lib/cache.js';
import { getSettings, setSetting, setAdhan, setOffset, setAlert, appVersion } from './lib/settings.js';
import { t, applyLang } from './lib/i18n.js';

applyLang();

const app = document.getElementById('app');
app.innerHTML = `
  <header class="brand"><span id="brand-name"></span><button id="gear">⚙</button></header>
  <main>
    <section id="home"></section>
    <section id="quran" hidden></section>
    <section id="map-tab" hidden></section>
    <section id="guide" hidden></section>
    <section id="scan" hidden></section>
    <section id="settings" hidden></section>
    <section id="prayer-settings" hidden></section>
    <section id="quran-settings" hidden></section>
    <section id="map-settings" hidden></section>
    <section id="guide-settings" hidden></section>
    <section id="scan-settings" hidden></section>
    <section id="qibla" hidden></section>
  </main>
  <nav class="tabs">
    <button data-tab="home" class="active"></button>
    <button data-tab="quran"></button>
    <button data-tab="map-tab"></button>
    <button data-tab="guide"></button>
    <button data-tab="scan"></button>
  </nav>`;
const TAB_LABELS = { home: 'الصلاة', quran: 'القرآن', 'map-tab': 'الخريطة', guide: 'الدليل', scan: 'المنتجات' };
function labelShell() {
  document.getElementById('brand-name').textContent = t('نور الإسلام');
  document.getElementById('gear').setAttribute('aria-label', t('الإعدادات'));
  app.querySelectorAll('.tabs button').forEach((b) => { b.textContent = t(TAB_LABELS[b.dataset.tab]); });
}
labelShell();
const root = document.getElementById('home');
let currentLoc = null;
const mounted = {};

async function locationForTabs() {
  if (currentLoc) return currentLoc;
  const { getLocation: gl } = await import('./lib/location.js');
  currentLoc = await gl();
  return currentLoc;
}

const mounters = {
  async quran(el) {
    const [{ loadQuran }, { mountQuran }, { createPlayer }, { fetchTafsir }] = await Promise.all([
      import('./lib/quran.js'), import('./ui/quran.js'), import('./lib/audio.js'), import('./lib/tafsir.js'),
    ]);
    mountQuran(el, { quran: await loadQuran(), player: createPlayer(), fetchTafsir });
  },
  async 'map-tab'(el) {
    const [{ mountMap }, { fetchPlaces }, { fetchRadar, fetchPointWeather }] = await Promise.all([
      import('./ui/map.js'), import('./lib/places.js'), import('./lib/weathermap.js'),
    ]);
    const location = await locationForTabs();
    return mountMap(el, { location, fetchPlaces, fetchRadar, fetchPointWeather });
  },
  async guide(el) {
    const [{ mountGuide }, { fetchPlaces }, { countryFromLocation, emergencyFor }] = await Promise.all([
      import('./ui/guide.js'), import('./lib/places.js'), import('./lib/emergency.js'),
    ]);
    mountGuide(el, { getLocation: locationForTabs, fetchPlaces, countryFromLocation, emergencyFor });
  },
};

function remount(tab) {
  mounted[tab] = null;
  const el = document.getElementById(tab);
  if (el) el.textContent = '';
}

async function nativeNotif() {
  if (!isNative()) return null;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const { ensureAdhanPermissions } = await import('./lib/permissions.js');
  return {
    async check() {
      const { display } = await LocalNotifications.checkPermissions();
      let exact = 'granted';
      try { exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm; } catch { /* old Android */ }
      return `${t('الإشعارات')}: ${t(display === 'granted' ? 'ممنوحة' : 'غير ممنوحة')} · ${t('المنبّه الدقيق')}: ${t(exact === 'granted' ? 'ممنوح' : 'غير ممنوح')}`;
    },
    request: () => ensureAdhanPermissions(LocalNotifications),
    async test() {
      if (!(await ensureAdhanPermissions(LocalNotifications))) return false;
      const { ADHAN_CHANNEL } = await import('./lib/scheduler.js');
      for (const id of ['adhan', 'adhan-v2']) await LocalNotifications.deleteChannel({ id }).catch(() => {});
      await LocalNotifications.createChannel({ ...ADHAN_CHANNEL, name: t(ADHAN_CHANNEL.name), visibility: 1, vibration: true }).catch(() => {});
      await LocalNotifications.schedule({ notifications: [{ id: 999999, title: t('تجربة الأذان'), body: t('هكذا سيصلك التنبيه'), channelId: ADHAN_CHANNEL.id, schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }] });
      return true;
    },
  };
}

function applyDisplay() {
  document.documentElement.style.setProperty('--ayah-size', `${getSettings().ayahSize}rem`);
}

async function onSettingChange(key) {
  applyDisplay();
  if (key === 'lang') {
    applyLang();
    labelShell();
    Object.keys(mounted).filter((k) => k !== 'settings').forEach(remount);
    cacheSet('scheduledDay', '', 1);
    if (currentLoc) await load(currentLoc, true);
    const cur = app.querySelector('main > section:not([hidden])');
    if (cur && cur.id !== 'home' && cur.id !== 'settings') showTab(cur.id, app.querySelector(`.tabs button[data-tab="${cur.id}"]`));
    return;
  }
  if (['method', 'school', 'hijriAdjust', 'highLat', 'offsets', 'showSunrise', 'showSeconds', 'dateMode', 'showNight', 'imsakMinutes', 'location', 'timeFormat', 'tempUnit'].includes(key) && currentLoc) {
    if (key === 'location') currentLoc = null;
    try { currentLoc = currentLoc || await getLocation(); } catch { /* keep screen as is */ }
    if (currentLoc) await load(currentLoc, true);
  }
  if (['adhan', 'alert', 'preMinutes'].includes(key) && currentLoc && isNative()) {
    cacheSet('scheduledDay', '', 1);
    await load(currentLoc, true);
  }
  if (['quran', 'ayahSize', 'resumeLast'].includes(key)) remount('quran');
  if (['distUnit', 'tempUnit', 'location'].includes(key)) { remount('guide'); remount('map-tab'); }
  if (key.startsWith('map')) remount('map-tab');
  if (key.startsWith('guide')) remount('guide');
  if (key.startsWith('scan')) remount('scan');
}

mounters.settings = async (el) => {
  const [{ mountSettings }, { searchCity, saveLocation }] = await Promise.all([import('./ui/settings.js'), import('./lib/location.js')]);
  const notif = await nativeNotif();
  mountSettings(el, {
    getSettings, setSetting, setAdhan, onChange: onSettingChange, notif, searchCity, saveLocation,
    useGps: async () => { currentLoc = await getLocation(true); return currentLoc; },
    getLabel: () => currentLoc?.label || cacheGetStale('lastLocation')?.label || '',
    version: appVersion(),
  });
};

mounters['prayer-settings'] = async (el) => {
  const { mountPrayerSettings } = await import('./ui/prayer-settings.js');
  const notif = await nativeNotif();
  mountPrayerSettings(el, {
    getSettings, setSetting, setOffset, setAlert, onChange: onSettingChange, notif,
    onBack: () => showTab('home', app.querySelector('.tabs button[data-tab="home"]')),
  });
};

mounters['quran-settings'] = async (el) => {
  const { mountQuranSettings } = await import('./ui/quran-settings.js');
  mountQuranSettings(el, {
    getSettings, setSetting, onChange: onSettingChange,
    onBack: () => showTab('quran', app.querySelector('.tabs button[data-tab="quran"]')),
  });
};

mounters['map-settings'] = async (el) => {
  const { mountMapSettings } = await import('./ui/map-settings.js');
  mountMapSettings(el, {
    getSettings, setSetting, onChange: onSettingChange,
    onBack: () => showTab('map-tab', app.querySelector('.tabs button[data-tab="map-tab"]')),
  });
};

mounters['guide-settings'] = async (el) => {
  const { mountGuideSettings } = await import('./ui/guide-settings.js');
  mountGuideSettings(el, {
    getSettings, setSetting, onChange: onSettingChange,
    onBack: () => showTab('guide', app.querySelector('.tabs button[data-tab="guide"]')),
  });
};

mounters['scan-settings'] = async (el) => {
  const [{ mountScannerSettings }, cam] = await Promise.all([import('./ui/scanner-settings.js'), import('./lib/camera.js')]);
  mountScannerSettings(el, {
    getSettings, setSetting, cameraAvailable: cam.cameraSupported(),
    onChange: onSettingChange,
    onBack: () => showTab('scan', app.querySelector('.tabs button[data-tab="scan"]')),
  });
};

mounters.qibla = async (el) => {
  const [{ mountQibla }, { watchHeading }, loc] = await Promise.all([import('./ui/qibla.js'), import('./lib/qibla.js'), locationForTabs()]);
  return mountQibla(el, {
    location: loc, watch: watchHeading,
    onBack: () => { mounted.qibla = null; showTab('home', app.querySelector('.tabs button[data-tab="home"]')); },
  });
};

mounters.scan = async (el) => {
  const [{ mountScanner }, { fetchProduct }, cam] = await Promise.all([
    import('./ui/scanner.js'), import('./lib/product.js'), import('./lib/camera.js'),
  ]);
  mountScanner(el, { fetchProduct, startCamera: cam.cameraSupported() ? cam.startCamera : null });
};

async function showTab(tab, b) {
  app.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
  app.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== tab; });
  const el = document.getElementById(tab);
  if (mounters[tab] && !mounted[tab]) {
    mounted[tab] = 'loading';
    el.textContent = t('جارٍ التحميل…');
    try {
      el.textContent = '';
      mounted[tab] = (await mounters[tab](el)) || true;
    } catch {
      mounted[tab] = null;
      el.textContent = t('تعذر التحميل. تحقق من الاتصال وإذن الموقع ثم أعد المحاولة.');
    }
  } else if (mounted[tab]?.invalidate) {
    mounted[tab].invalidate();
  }
}

app.querySelector('.tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (b) showTab(b.dataset.tab, b);
});
document.getElementById('gear').addEventListener('click', () => showTab('settings', null));
document.getElementById('map-tab').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="map-settings"]')) showTab('map-settings', app.querySelector('.tabs button[data-tab="map-tab"]'));
});
document.getElementById('guide').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="guide-settings"]')) showTab('guide-settings', app.querySelector('.tabs button[data-tab="guide"]'));
});
document.getElementById('scan').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="scan-settings"]')) showTab('scan-settings', app.querySelector('.tabs button[data-tab="scan"]'));
});
document.getElementById('quran').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="quran-settings"]')) showTab('quran-settings', app.querySelector('.tabs button[data-tab="quran"]'));
});
root.addEventListener('click', (e) => {
  if (e.target.closest('[data-act="qibla"]')) showTab('qibla', app.querySelector('.tabs button[data-tab="home"]'));
  if (e.target.closest('[data-act="prayer-settings"]')) showTab('prayer-settings', app.querySelector('.tabs button[data-tab="home"]'));
});
let timer;
applyDisplay();

function isNative() { return window.Capacitor?.isNativePlatform?.(); }

async function load(loc, force = false) {
  const now = new Date();
  const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  try {
    const [today, tomorrow, weather] = await Promise.all([
      fetchDay(loc.lat, loc.lon, now),
      fetchDay(loc.lat, loc.lon, tomorrowDate).catch(() => null),
      fetchWeather(loc.lat, loc.lon).catch(() => null),
    ]);
    currentLoc = loc;
    clearInterval(timer);
    renderHome(root, { now, location: loc, today, tomorrow, weather });
    timer = startCountdown(root);
    if (isNative()) {
      const prev = cacheGetStale('scheduledFor');
      const moved = !prev || Math.abs(prev.lat - loc.lat) > 0.2 || Math.abs(prev.lon - loc.lon) > 0.2;
      const day = now.toDateString();
      if (force || moved || cacheGetStale('scheduledDay') !== day) {
        const { scheduleAdhan } = await import('./lib/scheduler.js');
        const n = await scheduleAdhan(loc.lat, loc.lon).catch(() => 0);
        if (n > 0) {
          cacheSet('scheduledFor', loc, 3650 * 864e5);
          cacheSet('scheduledDay', day, 3650 * 864e5);
        }
      }
    }
  } catch {
    renderHome(root, { now, error: 'no-data' });
  }
}

function wireCityForm() {
  const form = document.getElementById('city-form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = form.city.value.trim();
    if (!q) return;
    const results = await searchCity(q).catch(() => []);
    const ul = document.getElementById('city-results');
    ul.innerHTML = results.map((r, i) => `<li><button data-i="${i}">${r.label.replace(/</g, '&lt;')}</button></li>`).join('') || `<li>${t('لا نتائج')}</li>`;
    ul.onclick = (ev) => {
      const b = ev.target.closest('button[data-i]');
      if (!b) return;
      const loc = results[+b.dataset.i];
      saveLocation(loc);
      start();
    };
  });
}

async function start() {
  try {
    await load(await getLocation());
  } catch (e) {
    if (e instanceof LocationUnavailable) {
      renderHome(root, { now: new Date(), error: 'no-location' });
      wireCityForm();
    } else throw e;
  }
}
start();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
