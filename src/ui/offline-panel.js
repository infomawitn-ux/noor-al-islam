// The download buttons: a panel for the books and one button per surah for the recitation.
import { t as tr } from '../lib/i18n.js';
import { TAFSIRS } from '../lib/tafsir.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const running = new Map(); // job -> percent; lives on while the reader moves to other screens

const label = (job) => tr('جارٍ التنزيل… {p}٪', { p: running.get(job) });

async function start(job, work, repaint, fail) {
  if (running.has(job)) return;
  running.set(job, 0);
  repaint();
  try {
    await work((p) => { running.set(job, p); document.querySelectorAll(`[data-job="${job}"]`).forEach((b) => { b.textContent = label(job); }); });
    running.delete(job);
    repaint();
  } catch {
    running.delete(job);
    repaint();
    fail(tr('تعذر التنزيل. تحقق من الإنترنت ثم أعد المحاولة.'));
  }
}

const button = (job, done) => (running.has(job)
  ? `<button data-job="${job}" disabled>${label(job)}</button>`
  : done
    ? `<span class="saved">${tr('محمّل ✓')}</span> <button data-off="remove" data-job="${job}">${tr('حذف')}</button>`
    : `<button data-off="get" data-job="${job}">⬇ ${tr('تنزيل')}</button>`);

const row = (title, mb, control) => `<div class="off-row"><div><b>${esc(title)}</b><small>${tr('حوالي {n} ميغا', { n: mb })}</small></div><div>${control}</div></div>`;

// api: src/lib/offline.js, plus translation() -> the chosen translation or null, and sura(key, n)
export function offlinePanel(root, api, fail) {
  let chosen = null;
  async function paint() {
    const box = root.querySelector('#offline-box');
    if (!box) return;
    chosen = await api.translation().catch(() => null);
    const books = await Promise.all(TAFSIRS.map(async (x) => row(tr(x.name), api.SIZE_MB[x.id], button(`tafsir:${x.id}`, await api.hasTafsir(x.id)))));
    const meaning = chosen ? row(chosen.title, api.SIZE_MB.translation, button(`qe:${chosen.key}`, await api.hasTranslation(chosen.key))) : '';
    const sounds = await api.countAudio();
    box.innerHTML = `${meaning ? `<h2>${tr('ترجمة المعاني')}</h2>${meaning}` : ''}<h2>${tr('التفسير')}</h2>${books.join('')}
      <h2>${tr('التلاوة')}</h2><div>${tr('سور محمّلة للتلاوة: {n}', { n: sounds })}</div>
      ${sounds ? `<button data-off="remove" data-job="sounds">${tr('حذف كل التلاوة المحمّلة')}</button>` : ''}`;
  }
  async function act(b) {
    const [kind, id] = b.dataset.job.split(':');
    if (b.dataset.off === 'remove') {
      if (kind === 'tafsir') await api.removeTafsir(id);
      else if (kind === 'qe') await api.removeTranslation(id);
      else await api.removeAllAudio();
      return paint();
    }
    return start(b.dataset.job, (progress) => (kind === 'tafsir' ? api.downloadTafsir(id, progress) : api.downloadTranslation(id, api.sura, progress)), paint, fail);
  }
  return { paint, act };
}

// the button under a surah's name
export function surahSound(root, api, fail) {
  async function paint(reciter, surah, ayahs) {
    const box = root.querySelector('#surah-sound');
    if (!box) return;
    const job = `audio:${reciter}:${surah}`;
    if (running.has(job)) box.innerHTML = `<button data-job="${job}" disabled>${label(job)}</button>`;
    else if (await api.hasAudio(reciter, surah)) box.innerHTML = `<span class="saved">${tr('تلاوة هذه السورة محمّلة ✓')}</span>`;
    else box.innerHTML = `<button data-sound="${surah}">⬇ ${tr('تنزيل تلاوة هذه السورة')}</button>`;
  }
  const get = (reciter, surah, ayahs) => start(`audio:${reciter}:${surah}`, (progress) => api.downloadAudio(reciter, surah, ayahs, progress), () => paint(reciter, surah, ayahs), fail);
  return { paint, get };
}
