import { monthModel, weekdayNames, defaultWeekStart, hijriOf, hijriMonthStart, shiftHijri, sameDay, gregMonthName, hijriMonthName } from '../lib/calendar.js';
import { formatGregorian } from '../lib/dates.js';
import { getSettings } from '../lib/settings.js';
import { appNow } from '../lib/clock.js';
import { t as tr, currentLang } from '../lib/i18n.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// kind: 'greg' | 'hijri'. deps: { now() }
export function mountCalendar(root, kind, deps = {}) {
  const now = deps.now || appNow;
  const adj = () => (kind === 'hijri' ? getSettings().hijriAdjust || 0 : 0);
  const today = now();
  let ref = kind === 'greg' ? { y: today.getFullYear(), m: today.getMonth() } : { anchor: hijriMonthStart(today, adj()), adj: adj() };
  let view = 'month';
  let selected = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12);
  let weekStart = (() => { const w = getSettings().weekStart; return w === 'auto' || w == null ? defaultWeekStart() : Number(w); })();

  const shift = (months) => {
    if (kind === 'greg') {
      const d = new Date(ref.y, ref.m + months, 1);
      ref = { y: d.getFullYear(), m: d.getMonth() };
    } else ref = { anchor: shiftHijri(ref.anchor, adj(), months), adj: adj() };
  };

  function gridHtml(model, clickable) {
    const heads = weekdayNames(weekStart).map((d) => `<span class="cal-h">${esc(d)}</span>`).join('');
    const blanks = '<span></span>'.repeat(model.lead);
    const cells = model.days.map((c) => {
      const cls = ['cal-d', sameDay(c.date, today) ? 'today' : '', sameDay(c.date, selected) ? 'sel' : '', c.date.getDay() === 5 ? 'fri' : ''].join(' ');
      return clickable ? `<button class="${cls}" data-day="${c.date.getTime()}">${c.n}</button>` : `<span class="${cls}">${c.n}</span>`;
    }).join('');
    return `<div class="cal-grid">${heads}${blanks}${cells}</div>`;
  }
  const titleOf = (m) => `${esc(m.title.month)} ${m.title.year}${kind === 'hijri' ? ' ' + esc(tr('هـ')) : ''}`;

  function info() {
    const h = hijriOf(selected, getSettings().hijriAdjust || 0);
    const hm = hijriMonthName(selected, getSettings().hijriAdjust || 0);
    return `<div class="cal-info"><div>${esc(formatGregorian(selected))}</div><div>${h.d} ${esc(hm)} ${h.y} ${esc(tr('هـ'))}</div></div>`;
  }

  function render() {
    const nav = `<div class="cal-nav">
      <button data-act="year-" aria-label="${esc(tr('السنة السابقة'))}">«</button>
      <button data-act="month-" aria-label="${esc(tr('الشهر السابق'))}">‹</button>
      <b>${view === 'month' ? titleOf(monthModel(kind, ref, weekStart)) : esc(String(monthModel(kind, ref, weekStart).title.year)) + (kind === 'hijri' ? ' ' + esc(tr('هـ')) : '')}</b>
      <button data-act="month+" aria-label="${esc(tr('الشهر التالي'))}">›</button>
      <button data-act="year+" aria-label="${esc(tr('السنة التالية'))}">»</button></div>`;
    let body;
    if (view === 'month') {
      body = gridHtml(monthModel(kind, ref, weekStart), true) + info();
    } else {
      const start = ref;
      const minis = [];
      let r = kind === 'greg' ? { y: start.y, m: 0 } : { anchor: hijriMonthStart(shiftToYearStart(), adj()), adj: adj() };
      for (let i = 0; i < 12; i++) {
        const m = monthModel(kind, r, weekStart);
        minis.push(`<button class="cal-mini" data-jump="${i}"><b>${esc(m.title.month)}</b>${gridHtml(m, false)}</button>`);
        r = kind === 'greg' ? { y: r.y, m: r.m + 1 } : { anchor: shiftHijri(r.anchor, adj(), 1), adj: adj() };
      }
      body = `<div class="cal-year">${minis.join('')}</div>`;
    }
    root.innerHTML = `
      <div class="card cal">
        ${nav}
        <div class="cal-tools">
          <button data-act="today">${esc(tr('اليوم'))}</button>
          <button data-act="view">${esc(tr(view === 'month' ? 'عرض السنة كاملة' : 'عرض الشهر'))}</button>
          <label>${esc(tr('بداية الأسبوع'))} <select data-week>${[[6, 'السبت'], [0, 'الأحد'], [1, 'الاثنين']].map(([v, n]) => `<option value="${v}"${v === weekStart ? ' selected' : ''}>${esc(tr(n))}</option>`).join('')}</select></label>
        </div>
        ${body}
      </div>`;
  }

  // First month of the Hijri year being shown.
  function shiftToYearStart() {
    const h = hijriOf(ref.anchor, adj());
    return shiftHijri(ref.anchor, adj(), -(h.m - 1));
  }

  root.addEventListener('click', (e) => {
    const day = e.target.closest('[data-day]');
    if (day) { selected = new Date(Number(day.dataset.day)); render(); return; }
    const jump = e.target.closest('[data-jump]');
    if (jump) {
      const i = Number(jump.dataset.jump);
      if (kind === 'greg') ref = { y: ref.y, m: i };
      else ref = { anchor: shiftHijri(shiftToYearStart(), adj(), i), adj: adj() };
      view = 'month'; render(); return;
    }
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const a = b.dataset.act;
    if (a === 'month-') shift(-1);
    else if (a === 'month+') shift(1);
    else if (a === 'year-') shift(-12);
    else if (a === 'year+') shift(12);
    else if (a === 'today') {
      const n = now();
      ref = kind === 'greg' ? { y: n.getFullYear(), m: n.getMonth() } : { anchor: hijriMonthStart(n, adj()), adj: adj() };
      selected = new Date(n.getFullYear(), n.getMonth(), n.getDate(), 12);
    } else if (a === 'view') view = view === 'month' ? 'year' : 'month';
    render();
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-week]')) { weekStart = Number(e.target.value); render(); }
  });

  render();
  return { get view() { return view; }, get ref() { return ref; } };
}
