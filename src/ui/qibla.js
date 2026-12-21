import { qiblaBearing, distanceToKaabaKm, turnNeeded } from '../lib/qibla.js';
import { t as tr } from '../lib/i18n.js';

// deps: { location:{lat,lon}, onBack, watch(onHeading)->stop }
export function mountQibla(root, deps) {
  const { location: loc, onBack, watch } = deps;
  const bearing = qiblaBearing(loc.lat, loc.lon);
  const km = distanceToKaabaKm(loc.lat, loc.lon);
  let stop = null;
  let heard = false;

  root.innerHTML = `
    <div class="card"><button data-act="back">‹ ${tr('رجوع')}</button> <b>${tr('اتجاه القبلة')}</b></div>
    <div class="card qibla">
      <div class="qibla-dial" id="qibla-dial" aria-hidden="true">
        <div class="qibla-ring" id="qibla-ring"><span class="qibla-n">N</span></div>
        <div class="qibla-arrow" id="qibla-arrow">🕋</div>
      </div>
      <div class="qibla-info"><b id="qibla-deg">${Math.round(bearing)}°</b> ${tr('من الشمال')} · ${tr('{n} كم إلى مكة', { n: km })}</div>
      <div class="status" id="qibla-status" role="status">${tr('جارٍ تشغيل البوصلة…')}</div>
      <button data-act="toggle">${tr('إيقاف البوصلة')}</button>
      <small>${tr('ضع الهاتف أفقياً بعيداً عن المعادن والمغانط. إن كانت الإبرة غير دقيقة حرّك الهاتف على شكل ∞.')}</small>
    </div>`;
  const q = (id) => root.querySelector('#' + id);
  const status = (m) => { q('qibla-status').textContent = m; };

  function onHeading(h) {
    heard = true;
    q('qibla-ring').style.transform = `rotate(${-h}deg)`;
    q('qibla-arrow').style.transform = `rotate(${bearing - h}deg)`;
    const d = Math.round(turnNeeded(h, bearing));
    status(Math.abs(d) <= 5 ? tr('أنت متجه نحو القبلة ✓') : tr(d > 0 ? 'أدر الهاتف {n}° لليمين' : 'أدر الهاتف {n}° لليسار', { n: Math.abs(d) }));
    q('qibla-dial').classList.toggle('on', Math.abs(d) <= 5);
  }

  function start() {
    stop?.();
    heard = false;
    stop = watch ? watch(onHeading) : null;
    q('qibla-arrow').style.transform = `rotate(${bearing}deg)`;
    status(tr('جارٍ تشغيل البوصلة…'));
    root.querySelector('[data-act=toggle]').textContent = tr('إيقاف البوصلة');
    setTimeout(() => { if (stop && !heard) status(tr('لا يوجد حساس بوصلة في هذا الجهاز. اتجه إلى {n}° من الشمال.', { n: Math.round(bearing) })); }, 2500);
  }
  function halt() {
    stop?.(); stop = null;
    root.querySelector('[data-act=toggle]').textContent = tr('تشغيل البوصلة');
    status(tr('اتجاه القبلة {n}° من الشمال.', { n: Math.round(bearing) }));
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    if (b.dataset.act === 'back') { halt(); onBack?.(); }
    else if (b.dataset.act === 'toggle') { if (stop) halt(); else start(); }
  });

  start();
  return { start, halt, bearing };
}
