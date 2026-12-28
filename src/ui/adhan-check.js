import { t } from '../lib/i18n.js';

const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// deps: { status(), open(setting), rearm(), test(), done() }
export async function mountAdhanCheck(root, deps) {
  let note = '';
  async function render() {
    const s = await deps.status().catch(() => null);
    if (!s) { root.innerHTML = `<div class="card">${t('هذا الفحص يعمل في تطبيق أندرويد فقط.')}</div>`; return; }
    const rows = [
      [s.notifications, t('الإشعارات مسموح بها'), 'notifications'],
      [s.exact, t('المنبّه الدقيق مسموح به'), 'exact'],
      [s.battery, t('البطارية بلا تقييد (مهم في هواتف Samsung)'), 'battery'],
      [s.fullScreen, t('الظهور بملء الشاشة مسموح به'), 'fullScreen'],
      [s.volume > 0, t('صوت المنبّه في الهاتف مرتفع'), 'sound'],
      [s.ringer !== false, t('الهاتف ليس صامتاً (في الصامت لا يصدر الأذان صوتاً)'), 'sound'],
    ];
    const armed = s.expected > 0 && s.armed >= s.expected;
    const next = s.nextAt ? new Date(s.nextAt).toTimeString().slice(0, 5) : '—';
    root.innerHTML = `<div class="card"><h2>${t('فحص الأذان')}</h2>
      ${rows.map(([ok, label, what]) => `<div class="check ${ok ? 'ok' : 'bad'}"><span>${ok ? '✓' : '✗'} ${label}</span>
        ${ok ? '' : `<button data-open-setting="${what}">${t('إصلاح')}</button>`}</div>`).join('')}
      <div class="check ${armed ? 'ok' : 'bad'}"><span>${armed ? '✓' : '✗'} ${t('منبهات الأربع والعشرين ساعة القادمة: {a} من {b}', { a: s.armed, b: s.expected })} · ${t('التالي: {t}', { t: next })}</span></div>
      <button data-act="rearm">${t('أعد ضبط المنبهات الآن')}</button>
      <button data-act="test">${t('جرّب الأذان بعد دقيقة')}</button>
      <div class="status">${note}</div>
      <h3>${t('سجل آخر أذان')} · ${esc(s.version || '')}${s.android ? ` · API ${esc(s.android)}` : ''}</h3>
      <pre class="adhan-log" dir="ltr">${esc(s.log || '—')}</pre>
      <button data-act="done">${t('تم')}</button></div>`;
  }
  root.onclick = async (e) => {
    const fix = e.target.closest('[data-open-setting]');
    if (fix) { deps.open(fix.dataset.openSetting); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'rearm') { await deps.rearm(); note = t('تم ضبط المنبهات.'); await render(); }
    else if (act === 'test') { note = (await deps.test()) ? t('اقفل الهاتف الآن، وسيصلك الأذان بعد دقيقة.') : t('تعذر إرسال التجربة. تحقق من الأذونات.'); await render(); }
    else if (act === 'done') deps.done();
  };
  // coming back from the phone's settings shows the new state
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !root.hidden) render(); });
  await render();
}
