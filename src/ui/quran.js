import { surahAyahs, pageAyahs } from '../lib/quran.js';
import { searchAyahs } from '../lib/search.js';
import { RECITERS } from '../lib/audio.js';
import { TAFSIRS } from '../lib/tafsir.js';
import { t as tr, isRtl } from '../lib/i18n.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PREF = 'rf:prefs';

function loadPrefs() {
  try { return { reciter: RECITERS[0].id, tafsir: TAFSIRS[0].id, ...JSON.parse(localStorage.getItem(PREF) || '{}') }; }
  catch { return { reciter: RECITERS[0].id, tafsir: TAFSIRS[0].id }; }
}
const savePrefs = (p) => { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch {} };

// deps: { quran, player, fetchTafsir }
export function mountQuran(root, deps) {
  const { quran, player, fetchTafsir } = deps;
  const prefs = loadPrefs();
  let view = { type: 'list' };
  let playing = null;

  const ayahHtml = (a, showSurah) => `
    <div class="ayah${playing === a.global ? ' playing' : ''}" data-g="${a.global}">
      <div class="ayah-text">${esc(a.text)} <span class="num">﴿${a.numberInSurah}﴾</span></div>
      ${showSurah ? `<small>${esc(quran.surahs[a.surah - 1].name)}</small>` : ''}
      <div class="ayah-actions">
        <button data-act="play" data-g="${a.global}">▶ ${tr('استماع')}</button>
        <button data-act="tafsir" data-g="${a.global}">${tr('تفسير')}</button>
      </div>
      <div class="tafsir" id="tafsir-${a.global}" hidden></div>
    </div>`;

  const settings = `
    <div class="card settings">
      <label>${tr('القارئ')} <select data-pref="reciter">${RECITERS.map((r) => `<option value="${r.id}"${r.id === prefs.reciter ? ' selected' : ''}>${esc(tr(r.name))}</option>`).join('')}</select></label>
      <label>${tr('التفسير')} <select data-pref="tafsir">${TAFSIRS.map((x) => `<option value="${x.id}"${x.id === prefs.tafsir ? ' selected' : ''}>${esc(tr(x.name))}</option>`).join('')}</select></label>
    </div>`;

  function render() {
    let body = '';
    if (view.type === 'list') {
      body = `<div class="card"><button data-act="mushaf">${tr('فتح المصحف الشريف (صفحات)')}</button></div>
        <div class="card">${quran.surahs.map((s) => `<button class="surah-row" data-act="surah" data-n="${s.n}"><span>${s.n}. ${esc(s.name)}</span><small>${tr('{n} آية', { n: s.count })}</small></button>`).join('')}</div>`;
    } else if (view.type === 'surah') {
      const s = quran.surahs[view.n - 1];
      const list = surahAyahs(quran, view.n);
      body = `<div class="card"><button data-act="back">‹ ${tr('السور')}</button> <b>${esc(s.name)}</b>
        <div><button data-act="play-range" data-from="${list[0].global}" data-to="${list.at(-1).global}">▶ ${tr('تشغيل السورة آية بآية')}</button></div></div>
        <div class="card">${view.n !== 1 && view.n !== 9 ? '<div class="bism">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : ''}${list.map((a) => ayahHtml(a)).join('')}</div>`;
    } else if (view.type === 'page') {
      const list = pageAyahs(quran, view.page);
      body = `<div class="card"><button data-act="back">‹ ${tr('السور')}</button>
        <button data-act="page" data-p="${view.page - 1}"${view.page <= 1 ? ' disabled' : ''}>${isRtl() ? '›' : '‹'}</button>
        <span>${tr('صفحة')} <input class="page-input" type="number" min="1" max="604" value="${view.page}" /> / 604</span>
        <button data-act="page" data-p="${view.page + 1}"${view.page >= 604 ? ' disabled' : ''}>${isRtl() ? '‹' : '›'}</button>
        <div><button data-act="play-range" data-from="${list[0]?.global}" data-to="${list.at(-1)?.global}">▶ ${tr('تشغيل الصفحة')}</button></div></div>
        <div class="card">${list.map((a) => ayahHtml(a, a.numberInSurah === 1)).join('')}</div>`;
    } else if (view.type === 'search') {
      body = `<div class="card"><button data-act="back">‹ ${tr('السور')}</button> ${tr('نتائج البحث')} (${view.results.length})</div>
        <div class="card">${view.results.map((a) => ayahHtml(a, true)).join('') || `<p>${tr('لا نتائج')}</p>`}</div>`;
    }
    root.innerHTML = `
      <form class="card search" data-form="search"><input name="q" placeholder="${tr('ابحث في الآيات…')}" value="${view.type === 'search' ? esc(view.q) : ''}" /><button>${tr('بحث')}</button></form>
      ${settings}${body}<div class="status" role="status"></div>`;
  }

  const status = (msg) => { const el = root.querySelector('.status'); if (el) el.textContent = msg || ''; };
  const mark = (g) => {
    playing = g;
    root.querySelectorAll('.ayah').forEach((el) => el.classList.toggle('playing', Number(el.dataset.g) === g));
    const el = root.querySelector(`.ayah[data-g="${g}"]`);
    el?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  };

  root.addEventListener('submit', (e) => {
    if (e.target.dataset.form !== 'search') return;
    e.preventDefault();
    const q = e.target.querySelector('input[name=q]').value;
    view = { type: 'search', q, results: searchAyahs(quran, q, 50) };
    render();
  });
  root.addEventListener('change', (e) => {
    if (e.target.dataset.pref) { prefs[e.target.dataset.pref] = e.target.value; savePrefs(prefs); }
    if (e.target.classList.contains('page-input')) {
      const p = Math.min(604, Math.max(1, Number(e.target.value) || 1));
      view = { type: 'page', page: p }; render();
    }
  });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'surah') { view = { type: 'surah', n: Number(b.dataset.n) }; render(); }
    else if (act === 'mushaf') { view = { type: 'page', page: 1 }; render(); }
    else if (act === 'page') { view = { type: 'page', page: Number(b.dataset.p) }; render(); }
    else if (act === 'back') { player.stop(); view = { type: 'list' }; render(); }
    else if (act === 'play' || act === 'play-range') {
      const from = Number(act === 'play' ? b.dataset.g : b.dataset.from);
      const to = act === 'play' ? from : Number(b.dataset.to);
      status('');
      player.playRange(prefs.reciter, from, to, (ev) => {
        if (ev.type === 'ayah') { mark(ev.global); status(tr('جارٍ تحميل الصوت…')); }
        if (ev.type === 'playing') status('');
        if (ev.type === 'slow') status(tr('الصوت لا يصل بعد. تحقق من الإنترنت أو جرّب قارئاً آخر من الإعدادات.'));
        if (ev.type === 'error') status(`${tr('تعذر تشغيل الصوت')}${ev.reason ? ' (' + ev.reason + ')' : ''}. ${tr('تحقق من الإنترنت أو جرّب قارئاً آخر.')}`);
        if (ev.type === 'done') { mark(null); status(''); }
      });
    } else if (act === 'tafsir') {
      const g = Number(b.dataset.g);
      const box = root.querySelector(`#tafsir-${g}`);
      if (!box.hidden) { box.hidden = true; return; }
      box.hidden = false; box.textContent = tr('جارٍ التحميل…');
      try { box.textContent = await fetchTafsir(g, prefs.tafsir); }
      catch (err) { box.textContent = err.message; }
    }
  });

  render();
  return { getView: () => view };
}
