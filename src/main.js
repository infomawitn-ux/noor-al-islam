import './styles.css';
import { renderHome, startCountdown } from './ui/home.js';
import { getLocation, saveLocation, searchCity, placeName, rememberPlace, LocationUnavailable } from './lib/location.js';
import { fetchDay } from './lib/prayer.js';
import { fetchWeather } from './lib/weather.js';
import { cacheGetStale, cacheSet } from './lib/cache.js';
import { getSettings, setSetting, setAdhan, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, appVersion } from './lib/settings.js';
import { t, applyLang, isRtl } from './lib/i18n.js';
import { mountDashboard } from './ui/dashboard.js';
import { appNow } from './lib/clock.js';
import { checkUpdate, checkUpdateNow } from './lib/update.js';
import { service, refreshServices } from './lib/services.js';
import { netNote } from './lib/online.js';
import { moveLargeCache } from './lib/store.js';

applyLang();

// The Play Store build (VITE_STORE=play) must not look for or download its own updates.
const STORE = import.meta.env.VITE_STORE === 'play';
const app = document.getElementById('app');
app.innerHTML = `
  <header class="brand"><button id="back" hidden></button><span id="brand-name"></span><button id="gear">⚙</button></header>
  <main>
    <section id="dashboard"></section>
    <section id="home" hidden></section>
    <section id="quran" hidden></section>
    <section id="map-tab" hidden></section>
    <section id="guide" hidden></section>
    <section id="scan" hidden></section>
    <section id="ai" hidden></section>
    <section id="offline-pack" hidden></section>
    <section id="adhkar" hidden></section>
    <section id="adhan-check" hidden></section>
    <section id="settings" hidden></section>
    <section id="prayer-settings" hidden></section>
    <section id="quran-settings" hidden></section>
    <section id="map-settings" hidden></section>
    <section id="guide-settings" hidden></section>
    <section id="scan-settings" hidden></section>
    <section id="qibla" hidden></section>
    <section id="cal-greg" hidden></section>
    <section id="cal-hijri" hidden></section>
  </main>`;
function labelShell() {
  document.getElementById('brand-name').textContent = t('مِشكاة');
  document.getElementById('gear').setAttribute('aria-label', t('الإعدادات'));
  const back = document.getElementById('back');
  back.setAttribute('aria-label', t('رجوع'));
  back.textContent = isRtl() ? '→' : '←';
}

// Where the back arrow leads from each screen.
const PARENT = {
  home: 'dashboard', quran: 'dashboard', 'map-tab': 'dashboard', guide: 'dashboard', scan: 'dashboard', ai: 'dashboard', adhkar: 'dashboard', settings: 'dashboard', 'offline-pack': 'dashboard',
  'cal-greg': 'dashboard', 'cal-hijri': 'dashboard', 'prayer-settings': 'home', 'adhan-check': 'dashboard', qibla: 'home', 'quran-settings': 'quran', 'map-settings': 'map-tab', 'guide-settings': 'guide', 'scan-settings': 'scan',
};
let toastTimer;
function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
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
  async adhkar(el) {
    const [{ mountAdhkar }, { loadQuran }] = await Promise.all([import('./ui/adhkar.js'), import('./lib/quran.js')]);
    const [data, quran] = await Promise.all([fetch('./data/adhkar.json').then((r) => r.json()), loadQuran()]);
    mountAdhkar(el, { data, quran, now: appNow, vibrate: (ms) => navigator.vibrate?.(ms) });
  },
  async ai(el) { (await import('./ui/ai.js')).mountAi(el); },
  async quran(el) {
    const [{ loadQuran }, { mountQuran }, { createPlayer }, { fetchTafsir }, qe, { loadPrefs }, saved] = await Promise.all([
      import('./lib/quran.js'), import('./ui/quran.js'), import('./lib/audio.js'), import('./lib/tafsir.js'), import('./lib/translations.js'), import('./lib/qprefs.js'), import('./lib/offline.js'),
    ]);
    const translations = { current: async () => qe.chooseTranslation(await qe.listTranslations(), loadPrefs().translation), sura: qe.fetchSura };
    const offline = { ...saved, translation: translations.current, sura: qe.fetchSura };
    mountQuran(el, { quran: await loadQuran(), player: createPlayer(undefined, saved.savedSound), fetchTafsir, translations, offline });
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
    mountGuide(el, { getLocation: locationForTabs, fetchPlaces, countryFromLocation, emergencyFor, placeName: (lat, lon, lang) => placeName(lat, lon, fetch, lang), now: appNow });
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
  const { registerPlugin } = await import('@capacitor/core');
  const AdhanScreen = registerPlugin('AdhanScreen');
  const { ensureAdhanPermissions } = await import('./lib/permissions.js');
  return {
    async check() {
      const { display } = await LocalNotifications.checkPermissions();
      let exact = 'granted';
      try { exact = (await LocalNotifications.checkExactNotificationSetting()).exact_alarm; } catch { /* old Android */ }
      const fs = (await AdhanScreen.status().catch(() => ({ allowed: true }))).allowed;
      const { notifications } = await LocalNotifications.getPending().catch(() => ({ notifications: [] }));
      return `${t('الإشعارات')}: ${t(display === 'granted' ? 'ممنوحة' : 'غير ممنوحة')} · ${t('المنبّه الدقيق')}: ${t(exact === 'granted' ? 'ممنوح' : 'غير ممنوح')} · ${t('العرض بملء الشاشة')}: ${t(fs ? 'ممنوح' : 'غير ممنوح')} · ${t('تنبيهات مجدولة: {n}', { n: notifications.length })}`;
    },
    request: () => ensureAdhanPermissions(LocalNotifications),
    preview: () => AdhanScreen.play({ title: t('تجربة الأذان'), stop: t('إيقاف الأذان وإغلاق') }),
    screen: {
      status: async () => (await AdhanScreen.status().catch(() => ({ allowed: true }))).allowed,
      open: () => AdhanScreen.openSettings().catch(() => {}),
    },
    async test(sec = 5) {
      if (!(await ensureAdhanPermissions(LocalNotifications))) return false;
      const { ADHAN_CHANNEL, adhanExtra } = await import('./lib/scheduler.js');
      for (const id of ['adhan', 'adhan-v2', 'adhan-v3']) await LocalNotifications.deleteChannel({ id }).catch(() => {});
      await LocalNotifications.createChannel({ ...ADHAN_CHANNEL, name: t(ADHAN_CHANNEL.name), visibility: 1, vibration: true }).catch(() => {});
      await LocalNotifications.schedule({ notifications: [{ id: 999999, title: t('تجربة الأذان'), body: t('هكذا سيصلك التنبيه'), channelId: ADHAN_CHANNEL.id, schedule: { at: new Date(Date.now() + sec * 1000), allowWhileIdle: true }, extra: adhanExtra('test', getSettings().adhanScreen) }] });
      return true;
    },
  };
}

function applyDisplay() {
  document.documentElement.style.setProperty('--ayah-size', `${getSettings().ayahSize}rem`);
}

async function onSettingChange(key) {
  applyDisplay();
  toast(t('تم حفظ الإعدادات ✓'));
  if (['showLive', 'dateMode', 'timeFormat', 'showSeconds', 'lang', 'clockOffsetSec'].includes(key)) dash.render();
  if (key === 'updateCheck') lookForUpdate();
  if (key === 'hijriAdjust') remount('cal-hijri');
  if (key === 'lang') {
    applyLang();
    labelShell();
    Object.keys(mounted).filter((k) => k !== 'settings').forEach(remount);
    cacheSet('scheduledDay2', '', 1);
    if (currentLoc) await load(currentLoc, true);
    const cur = app.querySelector('main > section:not([hidden])');
    if (cur && !['home', 'settings', 'dashboard'].includes(cur.id)) showTab(cur.id, null, { push: false });
    return;
  }
  if (['method', 'school', 'hijriAdjust', 'highLat', 'offsets', 'customAngles', 'fajrAngle', 'ishaAngle', 'fixedTimes', 'jumuahTime', 'resetPrayer', 'showSunrise', 'showSeconds', 'dateMode', 'showNight', 'imsakMinutes', 'location', 'timeFormat', 'tempUnit', 'clockOffsetSec'].includes(key) && currentLoc) {
    if (key === 'location') currentLoc = null;
    try { currentLoc = currentLoc || await getLocation(); } catch { /* keep screen as is */ }
    if (currentLoc) await load(currentLoc, true);
  }
  if (['adhan', 'alert', 'preMinutes', 'preBy', 'iqamaBy', 'quiet', 'suhoorAlert', 'qiyamAlert', 'scheduleDays', 'adhanScreen', 'adhanOnSilent'].includes(key) && currentLoc && isNative()) {
    cacheSet('scheduledDay2', '', 1);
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
    version: appVersion(), checkNow, store: STORE,
    openOffline: () => showTab('offline-pack', null),
  });
};

// What the phone really computes, in one block the user can screenshot.
async function diagnose() {
  const s = getSettings();
  const loc = currentLoc || cacheGetStale('lastLocation');
  const lines = [`app ${appVersion()}`, `location ${loc ? loc.lat.toFixed(3) + ',' + loc.lon.toFixed(3) + ' ' + (loc.label || '') : 'none'}`,
    `method=${JSON.stringify(s.method)} school=${s.school} highLat=${s.highLat} customAngles=${s.customAngles}`,
    `offsets=${JSON.stringify(s.offsets)} fixed=${JSON.stringify(s.fixedTimes)}`, `clockOffsetSec=${s.clockOffsetSec || 0}`, `phone now ${new Date().toString().slice(0, 33)}`];
  if (loc) {
    try {
      const d = appNow(); const p = (n) => String(n).padStart(2, '0');
      const day = await fetchDay(loc.lat, loc.lon, d);
      lines.push(`app Fajr=${day.times.Fajr} Isha=${day.times.Isha} tz=${day.tz} method=${day.method}`);
      const m = s.method !== 'auto' && !s.customAngles ? `&method=${s.method}` : '';
      const r = await fetch(`${service('aladhan')}/timings/${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}?latitude=${loc.lat}&longitude=${loc.lon}${m}`);
      const j = (await r.json()).data;
      lines.push(`direct Fajr=${j.timings.Fajr} Isha=${j.timings.Isha} method=${j.meta.method.id} ${j.meta.method.name} tz=${j.meta.timezone}`);
    } catch (e) { lines.push('error ' + (e?.message || e)); }
  }
  return lines.join('\n');
}

mounters['prayer-settings'] = async (el) => {
  const { mountPrayerSettings } = await import('./ui/prayer-settings.js');
  const notif = await nativeNotif();
  mountPrayerSettings(el, {
    getSettings, setSetting, setOffset, setAlert, setMapEntry, setQuiet, resetPrayerSettings, onChange: onSettingChange, notif, diagnose, openCheck: () => showTab('adhan-check', null),
    onBack: () => showTab('home', app.querySelector('.tabs button[data-tab="home"]')),
  });
};

mounters['adhan-check'] = async (el) => {
  const [{ mountAdhanCheck }, { registerPlugin }] = await Promise.all([import('./ui/adhan-check.js'), import('@capacitor/core')]);
  const native = registerPlugin('AdhanQueue');
  const notif = await nativeNotif();
  await mountAdhanCheck(el, {
    status: () => native.status(),
    open: (what) => native.open({ what }),
    rearm: async () => { armedThisRun = false; cacheSet('scheduledDay2', '', 1); if (currentLoc) await load(currentLoc, true); },
    test: async () => Boolean(notif && await notif.test(60)),
    done: () => showTab('dashboard', null),
  });
};

mounters['offline-pack'] = async (el) => {
  const [{ mountOfflinePack }, saved, qe, { loadPrefs }] = await Promise.all([
    import('./ui/offline-pack.js'), import('./lib/offline.js'), import('./lib/translations.js'), import('./lib/qprefs.js'),
  ]);
  const translation = async () => qe.chooseTranslation(await qe.listTranslations(), loadPrefs().translation);
  return mountOfflinePack(el, { ...saved, translation, sura: qe.fetchSura }, () => { setSetting('offlineAsk', 'done'); dash.render(); });
};

mounters['quran-settings'] = async (el) => {
  const { mountQuranSettings } = await import('./ui/quran-settings.js');
  const { listTranslations } = await import('./lib/translations.js');
  mountQuranSettings(el, {
    getSettings, setSetting, onChange: onSettingChange, listTranslations,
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

mounters['cal-greg'] = async (el) => (await import('./ui/calendar.js')).mountCalendar(el, 'greg');
mounters['cal-hijri'] = async (el) => (await import('./ui/calendar.js')).mountCalendar(el, 'hijri');

mounters.scan = async (el) => {
  const [{ mountScanner }, { fetchProduct }, cam] = await Promise.all([
    import('./ui/scanner.js'), import('./lib/product.js'), import('./lib/camera.js'),
  ]);
  mountScanner(el, { fetchProduct, startCamera: cam.cameraSupported() ? cam.startCamera : null });
};

async function showTab(tab, b, opts = {}) {
  app.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== tab; });
  document.getElementById('back').hidden = tab === 'dashboard';
  document.getElementById('gear').hidden = tab === 'settings';
  window.scrollTo(0, 0);
  if (opts.push !== false) {
    try { history.pushState({ tab }, ''); } catch { /* history unavailable */ }
  }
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
  netNote(el);
}

function currentTab() { return app.querySelector('main > section:not([hidden])')?.id || 'dashboard'; }
// Same path as the phone's own back button, so the two never disagree.
document.getElementById('back').addEventListener('click', () => {
  if (history.state?.tab && history.state.tab !== 'dashboard') history.back();
  else showTab(PARENT[currentTab()] || 'dashboard', null);
});
window.addEventListener('popstate', (e) => showTab(e.state?.tab || 'dashboard', null, { push: false }));
try { history.replaceState({ tab: 'dashboard' }, ''); } catch { /* history unavailable */ }
let dashData = null;
let pendingUpdate = null;
const dash = mountDashboard(document.getElementById('dashboard'), {
  open: (tab) => showTab(tab, null),
  getData: () => dashData,
  getUpdate: () => (pendingUpdate && pendingUpdate.version !== getSettings().dismissedUpdate ? pendingUpdate : null),
  dismissUpdate: (v) => setSetting('dismissedUpdate', v || ''),
  // inside the app the download goes through Android's download manager; the web build just opens the link
  downloadUpdate: async (url, version) => {
    if (!isNative()) { window.open(url, '_blank', 'noopener'); return; }
    const { registerPlugin } = await import('@capacitor/core');
    return registerPlugin('AppUpdate').download({ url, version });
  },
  screenAllowed: async () => {
    if (!isNative()) return true;
    const { registerPlugin } = await import('@capacitor/core');
    return (await registerPlugin('AdhanScreen').status().catch(() => ({ allowed: true }))).allowed;
  },
  openScreenSettings: async () => {
    const { registerPlugin } = await import('@capacitor/core');
    registerPlugin('AdhanScreen').openSettings().catch(() => {});
  },
  // the user tapped their location: find them again, name the place, and recompute everything for it
  locate: async () => {
    setSetting('locationMode', 'gps');
    const loc = await getLocation(true);
    const name = await placeName(loc.lat, loc.lon);
    if (name) { rememberPlace(loc, name); loc.label = name; saveLocation(loc); }
    await load(loc, true);
    return loc.label;
  },
});
async function lookForUpdate() {
  if (STORE || !getSettings().updateCheck) { pendingUpdate = null; dash.render(); return; }
  pendingUpdate = await checkUpdate(appVersion());
  dash.render();
}
lookForUpdate();
async function checkNow() {
  const r = await checkUpdateNow(appVersion());
  if (r.state === 'new') { setSetting('dismissedUpdate', ''); pendingUpdate = r.update; dash.render(); }
  else if (r.state === 'current') { pendingUpdate = null; dash.render(); }
  return r;
}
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

// The prayer screen: opens when an adhan alert is tapped or arrives while the app is on screen,
// and when the phone launched the app from the lock screen for it.
async function wireAdhanScreen() {
  if (!isNative()) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const { showAdhanScreen } = await import('./ui/adhan-screen.js');
  const { registerPlugin } = await import('@capacitor/core');
  const AdhanScreen = registerPlugin('AdhanScreen');
  const open = (n) => {
    const prayer = n?.extra?.prayer;
    if (!prayer || !n.extra.fullScreen) return;
    // the adhan lasts 154 s; afterwards the page closes and lets the screen go off
    showAdhanScreen(prayer, {
      autoCloseMs: 170000,
      onClose: () => {
        LocalNotifications.removeAllDeliveredNotifications().catch(() => {});
        AdhanScreen.leave().catch(() => {});
      },
    });
  };
  LocalNotifications.addListener('localNotificationActionPerformed', (e) => open(e.notification));
  // an adhan that arrives now has its own native page
  LocalNotifications.addListener('localNotificationReceived', (n) => { if (!n?.extra?.adhan) open(n); });
}
wireAdhanScreen();

let armedThisRun = false;
async function load(loc, force = false) {
  const now = appNow();
  const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  try {
    const [today, tomorrow, weather] = await Promise.all([
      fetchDay(loc.lat, loc.lon, now),
      fetchDay(loc.lat, loc.lon, tomorrowDate).catch(() => null),
      fetchWeather(loc.lat, loc.lon).catch(() => null),
    ]);
    currentLoc = loc;
    dashData = { today, tomorrow, location: loc };
    dash.tick();
    clearInterval(timer);
    renderHome(root, { now, location: loc, today, tomorrow, weather });
    timer = startCountdown(root);
    if (isNative()) {
      const prev = cacheGetStale('scheduledFor');
      const moved = !prev || Math.abs(prev.lat - loc.lat) > 0.2 || Math.abs(prev.lon - loc.lon) > 0.2;
      const day = now.toDateString();
      const { scheduleAdhan, rearmReason } = await import('./lib/scheduler.js');
      const why = rearmReason({ force, moved, storedDay: cacheGetStale('scheduledDay2'), day, armed: armedThisRun });
      if (why) {
        const n = await scheduleAdhan(loc.lat, loc.lon, appNow(), { prompt: why === 'change' }).catch(() => 0);
        if (n > 0) {
          armedThisRun = true;
          cacheSet('scheduledFor', loc, 3650 * 864e5);
          cacheSet('scheduledDay2', day, 3650 * 864e5);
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
      renderHome(root, { now: appNow(), error: 'no-location' });
      wireCityForm();
    } else throw e;
  }
}
start().then(() => {
  // once: walk the user through what the adhan needs from the phone
  if (isNative() && !cacheGetStale('setupSeen')) {
    cacheSet('setupSeen', 1, 3650 * 864e5);
    showTab('adhan-check', null);
  }
});

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

for (const event of ['online', 'offline']) window.addEventListener(event, () => netNote(app.querySelector('main > section:not([hidden])')));
moveLargeCache();
refreshServices(); // a server that was swapped takes effect from the next request
