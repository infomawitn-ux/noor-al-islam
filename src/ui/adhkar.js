import { t } from '../lib/i18n.js';
import { surahAyahs } from '../lib/quran.js';
import { cacheGetStale, cacheSet } from '../lib/cache.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KEEP = 3650 * 24 * 3600 * 1000;
const TARGETS = [33, 34, 100, 0];

// Verses are taken from the bundled mushaf, never retyped.
export function dhikrText(quran, item) {
  if (!item.quran) return item.text;
  const [sura, from, to] = item.quran;
  return surahAyahs(quran, sura).slice(from - 1, to).map((a) => a.text).join(' \u06DD ');
}

// deps: { data (adhkar.json), quran, now(), vibrate(ms) }
export function mountAdhkar(root, deps) {
  const { data, quran } = deps;
  const now = () => deps.now?.() || new Date();
  const today = () => now().toDateString();
  const TABS = [['morning', t('أذكار الصباح')], ['evening', t('أذكار المساء')], ['prayer', t('بعد الصلاة')], ['sleep', t('أذكار النوم')], ['tasbih', t('المسبحة')]];
  let tab = now().getHours() >= 15 || now().getHours() < 3 ? 'evening' : 'morning';

  // today's progress survives leaving the screen; a new day starts clean
  const saved = cacheGetStale('adhkarDay');
  const done = saved?.day === today() ? saved.done : {};
  const bead = { phrase: 0, target: 33, count: 0, total: 0, ...cacheGetStale('tasbih') };

  const buzz = (ms) => deps.vibrate?.(ms);

  function listHtml() {
    const items = data[tab];
    return `${items.map((it) => {
      const left = Math.max(0, it.count - (done[it.id] || 0));
      return `<div class="card dhikr${left ? '' : ' finished'}">
        <p dir="rtl" lang="ar">${esc(dhikrText(quran, it))}</p>
        <small dir="rtl" lang="ar">${esc(it.ref)}</small>
        <button class="dhikr-count" data-id="${it.id}" data-count="${it.count}"${left ? '' : ' disabled'}>${left ? left : '✓'}</button></div>`;
    }).join('')}<button data-act="dhikr-reset">${t('إعادة العدّ')}</button>`;
  }

  function beadHtml() {
    return `<div class="card tasbih">
      <label>${t('الذكر')}<select id="phrase" dir="rtl">${data.tasbih.map((p, i) => `<option value="${i}"${i === bead.phrase ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
      <label>${t('الهدف')}<select id="target">${TARGETS.map((n) => `<option value="${n}"${n === bead.target ? ' selected' : ''}>${n || t('بدون')}</option>`).join('')}</select></label>
      <button class="bead" data-act="bead"><span id="bead-count">${bead.count}</span></button>
      <small>${t('المجموع')}: <b id="bead-total">${bead.total}</b></small>
      <button data-act="bead-reset">${t('تصفير')}</button></div>`;
  }

  function render() {
    root.innerHTML = `<div class="dhikr-tabs">${TABS.map(([id, label]) => `<button data-tab-id="${id}" aria-pressed="${id === tab}">${label}</button>`).join('')}</div>
      ${tab === 'tasbih' ? beadHtml() : listHtml()}`;
  }

  root.addEventListener('click', (e) => {
    const chosen = e.target.closest('[data-tab-id]');
    if (chosen) { tab = chosen.dataset.tabId; render(); return; }
    const c = e.target.closest('.dhikr-count');
    if (c) {
      const id = c.dataset.id;
      done[id] = (done[id] || 0) + 1;
      cacheSet('adhkarDay', { day: today(), done }, KEEP);
      const left = Number(c.dataset.count) - done[id];
      buzz(left > 0 ? 20 : 150);
      c.textContent = left > 0 ? String(left) : '✓';
      if (left <= 0) { c.disabled = true; c.closest('.dhikr').classList.add('finished'); }
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'dhikr-reset') {
      for (const it of data[tab]) delete done[it.id];
      cacheSet('adhkarDay', { day: today(), done }, KEEP);
      render();
    } else if (act === 'bead' || act === 'bead-reset') {
      if (act === 'bead') {
        bead.count += 1; bead.total += 1;
        const reached = bead.target && bead.count === bead.target;
        buzz(reached ? 300 : 25);
        if (bead.target && bead.count > bead.target) bead.count = 1; // next round
      } else { bead.count = 0; bead.total = 0; }
      cacheSet('tasbih', bead, KEEP);
      root.querySelector('#bead-count').textContent = bead.count;
      root.querySelector('#bead-total').textContent = bead.total;
    }
  });

  root.addEventListener('change', (e) => {
    if (e.target.id !== 'phrase' && e.target.id !== 'target') return;
    bead[e.target.id] = Number(e.target.value);
    bead.count = 0; bead.total = 0;
    cacheSet('tasbih', bead, KEEP);
    render();
  });

  render();
}
