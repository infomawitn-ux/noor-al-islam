// The screen behind "use the app without internet": two ready-made downloads, the reader chooses.
import { t as tr } from '../lib/i18n.js';
import { packItems, packSize, hasPack, downloadPack } from '../lib/pack.js';

const running = new Map(); // pack -> percent; lives on while the reader is on another screen
const TEXT = { basic: ['الحزمة الأساسية', 'التفسير الميسر وتفسير الجلالين'], full: ['الحزمة الكاملة', 'التفاسير الخمسة'] };

// api: see src/lib/pack.js; done() is told when a pack is complete
export function mountOfflinePack(root, api, done) {
  let failed = false;
  const label = (kind) => tr('جارٍ التنزيل… {p}٪', { p: running.get(kind) });

  async function card(kind) {
    const items = await packItems(kind, api);
    const withMeaning = items.length > (kind === 'basic' ? 2 : 5);
    const control = running.has(kind) ? `<button data-pack="${kind}" disabled>${label(kind)}</button>`
      : (await hasPack(items)) ? `<span class="saved">${tr('محمّل ✓')}</span>`
        : `<button data-pack="${kind}">⬇ ${tr('تنزيل')}</button>`;
    return `<div class="card"><h2>${tr(TEXT[kind][0])}</h2>
      <p>${tr(TEXT[kind][1])}${withMeaning ? ` + ${tr('ترجمة المعاني بلغتك')}` : ''}</p>
      <small>${tr('حوالي {n} ميغا', { n: packSize(items) })}</small><div>${control}</div></div>`;
  }

  async function paint() {
    const cards = (await card('basic')) + (await card('full'));
    root.innerHTML = `<div class="card"><h2>${tr('العمل بدون إنترنت')}</h2>
        <p>${tr('الصلاة والأذان ونص القرآن والأذكار والقبلة تعمل بدون إنترنت من الآن. للتفسير وترجمة المعاني تنزّلها مرة واحدة.')}</p>
        <small>${tr('التلاوة تُنزَّل سورة سورة من نافذة القرآن.')} ${tr('يُفضَّل التنزيل عبر الواي فاي.')}</small>
        <div class="status" role="status">${failed ? tr('تعذر التنزيل. تحقق من الإنترنت ثم أعد المحاولة.') : ''}</div></div>${cards}`;
  }

  root.addEventListener('click', async (e) => {
    const kind = e.target.closest('button[data-pack]')?.dataset.pack;
    if (!kind || running.size) return; // one at a time
    failed = false;
    running.set(kind, 0);
    try {
      const items = await packItems(kind, api);
      await paint();
      await downloadPack(items, (p) => {
        running.set(kind, p);
        const b = root.querySelector(`[data-pack="${kind}"]`);
        if (b) b.textContent = label(kind);
      });
      done?.();
    } catch { failed = true; }
    running.delete(kind);
    await paint();
  });

  paint();
  return { invalidate: paint };
}
