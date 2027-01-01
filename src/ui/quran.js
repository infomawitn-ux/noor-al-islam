import { surahAyahs, pageAyahs, ayahByGlobal } from '../lib/quran.js';
import { loadPrefs, savePrefs } from '../lib/qprefs.js';
import { TAFSIRS, tafsirById } from '../lib/tafsir.js';
import { getSettings } from '../lib/settings.js';
import { getBookmarks, isBookmarked, toggleBookmark, getLastRead, setLastRead } from '../lib/bookmarks.js';
import { searchAyahs } from '../lib/search.js';
import { t as tr, isRtl } from '../lib/i18n.js';
import { offlinePanel, surahSound } from './offline-panel.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// deps: { quran, player, fetchTafsir, translations?: { current(), sura(key, n) } }
export function mountQuran(root, deps) {
  const { quran, player, fetchTafsir } = deps;
  const prefs = loadPrefs();
  let view = { type: 'list' };
  let playing = null;
  const panel = deps.offline && offlinePanel(root, deps.offline, (m) => status(m));
  const sound = deps.offline && surahSound(root, deps.offline, (m) => status(m));
  const ayahsOf = (n) => surahAyahs(quran, n).map((a) => a.global);

  const ayahHtml = (a, showSurah) => `
    <div class="ayah${playing === a.global ? ' playing' : ''}" data-g="${a.global}">
      <div class="ayah-text">${esc(a.text)} <span class="num">﴿${a.numberInSurah}﴾</span></div>
      ${showSurah ? `<small>${esc(quran.surahs[a.surah - 1].name)}</small>` : ''}
      <div class="meaning" hidden></div>
      <div class="ayah-actions">
        <button data-act="play" data-g="${a.global}">▶ ${tr('استماع')}</button>
        <button data-act="tafsir" data-g="${a.global}">${tr('تفسير')}</button>
        <button data-act="bookmark" data-g="${a.global}" aria-label="${tr('إشارة مرجعية')}">${isBookmarked(a.global) ? '★' : '☆'}</button>
      </div>
      <div class="tafsir" id="tafsir-${a.global}" hidden></div>
    </div>`;

  function render() {
    let body = '';
    if (view.type === 'list') {
      const last = getSettings().resumeLast !== false ? getLastRead() : null;
      const bm = getBookmarks().length;
      body = `<div class="card"><button data-act="quran-settings">⚙ ${tr('إعدادات القرآن')}</button>
        ${last ? `<button data-act="resume">${tr('متابعة القراءة')}</button>` : ''}
        ${bm ? `<button data-act="bookmarks">★ ${tr('الإشارات المرجعية')} (${bm})</button>` : ''}
        ${panel ? `<button data-act="offline">⬇ ${tr('العمل بدون إنترنت')}</button>` : ''}</div>
        <div class="card"><button data-act="mushaf">${tr('فتح المصحف الشريف (صفحات)')}</button></div>
        <div class="card">${quran.surahs.map((s) => `<button class="surah-row" data-act="surah" data-n="${s.n}"><span>${s.n}. ${esc(s.name)}</span><small>${tr('{n} آية', { n: s.count })}</small></button>`).join('')}</div>`;
    } else if (view.type === 'surah') {
      const s = quran.surahs[view.n - 1];
      const list = surahAyahs(quran, view.n);
      body = `<div class="card"><button data-act="back">‹ ${tr('السور')}</button> <b>${esc(s.name)}</b>
        <div><button data-act="play-range" data-from="${list[0].global}" data-to="${list.at(-1).global}">▶ ${tr('تشغيل السورة آية بآية')}</button></div><div id="surah-sound"></div></div>
        <div class="card">${view.n !== 1 && view.n !== 9 ? '<div class="bism">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : ''}${list.map((a) => ayahHtml(a)).join('')}</div>`;
    } else if (view.type === 'offline') {
      body = `<div class="card"><button data-act="back">‹ ${tr('السور')}</button> <b>${tr('العمل بدون إنترنت')}</b>
        <p>${tr('نزّل ما تريده مرة واحدة، ثم يعمل بدون إنترنت.')}</p></div><div class="card" id="offline-box">${tr('جارٍ التحميل…')}</div>`;
    } else if (view.type === 'page') {
      const list = pageAyahs(quran, view.page);
      body = `<div class="card"><button data-act="back">‹ ${tr('السور')}</button>
        <button data-act="page" data-p="${view.page - 1}"${view.page <= 1 ? ' disabled' : ''}>${isRtl() ? '›' : '‹'}</button>
        <span>${tr('صفحة')} <input class="page-input" type="number" min="1" max="604" value="${view.page}" /> / 604</span>
        <button data-act="page" data-p="${view.page + 1}"${view.page >= 604 ? ' disabled' : ''}>${isRtl() ? '‹' : '›'}</button>
        <div><button data-act="play-range" data-from="${list[0]?.global}" data-to="${list.at(-1)?.global}">▶ ${tr('تشغيل الصفحة')}</button></div></div>
        <div class="card">${list.map((a) => ayahHtml(a, a.numberInSurah === 1)).join('')}</div>`;
    } else if (view.type === 'bookmarks') {
      const list = getBookmarks().map((g) => ayahByGlobal(quran, g)).filter(Boolean);
      body = `<div class="card"><button data-act="back">‹ ${tr('السور')}</button> ${tr('الإشارات المرجعية')} (${list.length})</div>
        <div class="card">${list.map((a) => ayahHtml(a, true)).join('') || `<p>${tr('لا إشارات مرجعية بعد')}</p>`}</div>`;
    } else if (view.type === 'search') {
      body = `<div class="card"><button data-act="back">‹ ${tr('السور')}</button> ${tr('نتائج البحث')} (${view.results.length})</div>
        <div class="card">${view.results.map((a) => ayahHtml(a, true)).join('') || `<p>${tr('لا نتائج')}</p>`}</div>`;
    }
    root.innerHTML = `
      <form class="card search" data-form="search"><input name="q" placeholder="${tr('ابحث في الآيات…')}" value="${view.type === 'search' ? esc(view.q) : ''}" /><button>${tr('بحث')}</button></form>
      <div class="meaning-source" hidden></div>
      ${body}<div class="status" role="status"></div>`;
    showMeanings();
    if (view.type === 'offline') panel.paint();
    if (view.type === 'surah') sound?.paint(loadPrefs().reciter, view.n, ayahsOf(view.n));
  }

  // the chosen translation under each ayah on screen, fetched surah by surah
  async function showMeanings() {
    const boxes = [...root.querySelectorAll('.ayah')];
    if (!boxes.length || !deps.translations) return;
    const source = root.querySelector('.meaning-source');
    try {
      const x = await deps.translations.current();
      if (!x) return;
      const suras = new Map();
      for (const el of boxes) {
        const a = ayahByGlobal(quran, Number(el.dataset.g));
        if (!suras.has(a.surah)) suras.set(a.surah, await deps.translations.sura(x.key, a.surah));
        const m = suras.get(a.surah)[a.numberInSurah];
        if (!m || !root.contains(el)) continue;
        const box = el.querySelector('.meaning');
        box.innerHTML = `<div class="meaning-text" dir="${x.dir}">${esc(m.text)}</div>${m.notes ? `<details dir="${x.dir}"><summary>${tr('الحواشي')}</summary>${esc(m.notes)}</details>` : ''}`;
        box.hidden = false;
      }
      source.textContent = `${tr('ترجمة المعاني')}: ${x.title} — QuranEnc.com (v${x.version})`;
    } catch { source.textContent = tr('تعذر تحميل ترجمة المعاني. تحقق من الإنترنت.'); }
    source.hidden = false;
  }

  const status = (msg) => { const el = root.querySelector('.status'); if (el) el.textContent = msg || ''; };
  const mark = (g) => {
    playing = g;
    root.querySelectorAll('.ayah').forEach((el) => el.classList.toggle('playing', Number(el.dataset.g) === g));
    const el = root.querySelector(`.ayah[data-g="${g}"]`);
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  };

  // Plays from..to with the saved repeat and speed; after a whole surah it may continue with the next one.
  function startPlayback(from, to, wholeSurah) {
    const st = getSettings();
    status('');
    player.playRange(loadPrefs().reciter, from, to, (ev) => {
      if (ev.type === 'ayah') { mark(ev.global); status(tr('جارٍ تحميل الصوت…')); }
      if (ev.type === 'playing') status('');
      if (ev.type === 'slow') status(tr('الصوت لا يصل بعد. تحقق من الإنترنت أو جرّب قارئاً آخر من الإعدادات.'));
      if (ev.type === 'error') status(`${tr('تعذر تشغيل الصوت')}${ev.reason ? ' (' + ev.reason + ')' : ''}. ${tr('تحقق من الإنترنت أو جرّب قارئاً آخر.')}`);
      if (ev.type === 'done') {
        mark(null); status('');
        if (wholeSurah && st.autoNext && view.type === 'surah' && view.n < quran.surahs.length) {
          view = { type: 'surah', n: view.n + 1 };
          setLastRead(view);
          render();
          const next = surahAyahs(quran, view.n);
          startPlayback(next[0].global, next.at(-1).global, true);
        }
      }
    }, { repeat: st.ayahRepeat, rate: st.playSpeed });
  }

  // the four schools as buttons, and under them the one chosen tafsir only
  async function showTafsir(box, g) {
    const x = tafsirById(loadPrefs().tafsir);
    box.innerHTML = `<div class="schools">${TAFSIRS.map((s) => `<button data-act="school" data-g="${g}" data-school="${s.id}" aria-pressed="${s.id === x.id}">${tr(s.school)}</button>`).join('')}</div>
      <b>${tr(x.name)}</b><div class="tafsir-text" dir="rtl" lang="ar">${tr('جارٍ التحميل…')}</div>`;
    const out = box.querySelector('.tafsir-text');
    try { out.textContent = await fetchTafsir(ayahByGlobal(quran, g), x.id); }
    catch (err) { out.textContent = err.message; }
  }

  root.addEventListener('submit', (e) => {
    if (e.target.dataset.form !== 'search') return;
    e.preventDefault();
    const q = e.target.querySelector('input[name=q]').value;
    view = { type: 'search', q, results: searchAyahs(quran, q, 50) };
    render();
  });
  root.addEventListener('change', (e) => {
    if (e.target.classList.contains('page-input')) {
      const p = Math.min(604, Math.max(1, Number(e.target.value) || 1));
      view = { type: 'page', page: p }; setLastRead(view); render();
    }
  });
  root.addEventListener('click', async (e) => {
    const off = e.target.closest('button[data-off]');
    if (off) { await panel.act(off); return; }
    const save = e.target.closest('button[data-sound]');
    if (save) { const n = Number(save.dataset.sound); await sound.get(loadPrefs().reciter, n, ayahsOf(n)); return; }
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'surah') { view = { type: 'surah', n: Number(b.dataset.n) }; setLastRead(view); render(); }
    else if (act === 'mushaf') { view = { type: 'page', page: 1 }; setLastRead(view); render(); }
    else if (act === 'page') { view = { type: 'page', page: Number(b.dataset.p) }; setLastRead(view); render(); }
    else if (act === 'resume') { const l = getLastRead(); if (l) { view = l; render(); } }
    else if (act === 'offline') { view = { type: 'offline' }; render(); }
    else if (act === 'bookmarks') { view = { type: 'bookmarks' }; render(); }
    else if (act === 'bookmark') { b.textContent = toggleBookmark(Number(b.dataset.g)) ? '★' : '☆'; }
    else if (act === 'back') { player.stop(); view = { type: 'list' }; render(); }
    else if (act === 'play' || act === 'play-range') {
      const from = Number(act === 'play' ? b.dataset.g : b.dataset.from);
      const to = act === 'play' ? from : Number(b.dataset.to);
      startPlayback(from, to, act === 'play-range' && view.type === 'surah');
    } else if (act === 'tafsir') {
      const g = Number(b.dataset.g);
      const box = root.querySelector(`#tafsir-${g}`);
      if (!box.hidden) { box.hidden = true; return; }
      box.hidden = false;
      await showTafsir(box, g);
    } else if (act === 'school') {
      savePrefs({ ...loadPrefs(), tafsir: b.dataset.school });
      await showTafsir(b.closest('.tafsir'), Number(b.dataset.g));
    }
  });

  render();
  return { getView: () => view };
}
