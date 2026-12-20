import './styles.css';
import { renderHome, startCountdown } from './ui/home.js';
import { getLocation, saveLocation, searchCity, LocationUnavailable } from './lib/location.js';
import { fetchDay } from './lib/prayer.js';
import { fetchWeather } from './lib/weather.js';
import { cacheGetStale, cacheSet } from './lib/cache.js';

const app = document.getElementById('app');
app.innerHTML = `
  <header class="brand">نور الإسلام</header>
  <main>
    <section id="home"></section>
    <section id="quran" hidden></section>
  </main>
  <nav class="tabs">
    <button data-tab="home" class="active">الصلاة</button>
    <button data-tab="quran">القرآن</button>
  </nav>`;
const root = document.getElementById('home');
let quranMounted = false;

app.querySelector('.tabs').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-tab]');
  if (!b) return;
  const tab = b.dataset.tab;
  app.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('active', x === b));
  document.getElementById('home').hidden = tab !== 'home';
  const q = document.getElementById('quran');
  q.hidden = tab !== 'quran';
  if (tab === 'quran' && !quranMounted) {
    quranMounted = true;
    q.textContent = 'جارٍ تحميل المصحف…';
    try {
      const [{ loadQuran }, { mountQuran }, { createPlayer }, { fetchTafsir }] = await Promise.all([
        import('./lib/quran.js'), import('./ui/quran.js'), import('./lib/audio.js'), import('./lib/tafsir.js'),
      ]);
      const quran = await loadQuran();
      mountQuran(q, { quran, player: createPlayer(), fetchTafsir });
    } catch {
      quranMounted = false;
      q.textContent = 'تعذر تحميل المصحف. تحقق من الاتصال ثم أعد المحاولة.';
    }
  }
});
let timer;

function isNative() { return window.Capacitor?.isNativePlatform?.(); }

async function load(loc) {
  const now = new Date();
  const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  try {
    const [today, tomorrow, weather] = await Promise.all([
      fetchDay(loc.lat, loc.lon, now),
      fetchDay(loc.lat, loc.lon, tomorrowDate).catch(() => null),
      fetchWeather(loc.lat, loc.lon).catch(() => null),
    ]);
    clearInterval(timer);
    renderHome(root, { now, location: loc, today, tomorrow, weather });
    timer = startCountdown(root);
    if (isNative()) {
      const prev = cacheGetStale('scheduledFor');
      const moved = !prev || Math.abs(prev.lat - loc.lat) > 0.2 || Math.abs(prev.lon - loc.lon) > 0.2;
      const day = now.toDateString();
      if (moved || cacheGetStale('scheduledDay') !== day) {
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
    ul.innerHTML = results.map((r, i) => `<li><button data-i="${i}">${r.label.replace(/</g, '&lt;')}</button></li>`).join('') || '<li>لا نتائج</li>';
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
