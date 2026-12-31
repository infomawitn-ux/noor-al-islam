import { RECITERS } from '../lib/audio.js';
import { TAFSIRS } from '../lib/tafsir.js';
import { loadPrefs, savePrefs } from '../lib/qprefs.js';
import { getBookmarks, clearBookmarks } from '../lib/bookmarks.js';
import { t as tr } from '../lib/i18n.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const opts = (list, cur) => list.map(([v, label]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`).join('');
const SIZES = () => [['1.2', tr('صغير')], ['1.4', tr('متوسط')], ['1.7', tr('كبير')], ['2', tr('كبير جداً')]];

// deps: { getSettings, setSetting, onChange, onBack, listTranslations? }
export function mountQuranSettings(root, deps) {
  const { getSettings, setSetting, onChange, onBack } = deps;

  let list = [];
  const translationOptions = (cur) => [['auto', tr('تلقائي (حسب اللغة)')], ['off', tr('بدون ترجمة')],
    ...list.map((x) => [x.key, x.title]),
    ...(['auto', 'off'].includes(cur) || list.some((x) => x.key === cur) ? [] : [[cur, cur]])];

  function render() {
    const s = getSettings();
    const prefs = loadPrefs();
    root.innerHTML = `
      <div class="card"><button data-act="back">‹ ${tr('رجوع')}</button> <b>${tr('إعدادات القرآن')}</b></div>
      <div class="card"><h2>${tr('القراءة')}</h2>
        <label>${tr('القارئ')} <select data-pref="reciter">${opts(RECITERS.map((r) => [r.id, tr(r.name)]), prefs.reciter)}</select></label>
        <label>${tr('التفسير')} <select data-pref="tafsir">${opts(TAFSIRS.map((x) => [x.id, tr(x.name)]), prefs.tafsir)}</select></label>
        <label>${tr('ترجمة المعاني')} <select data-pref="translation">${opts(translationOptions(prefs.translation), prefs.translation)}</select></label>
        <label>${tr('حجم خط الآيات')} <select data-set="ayahSize">${opts(SIZES(), String(s.ayahSize))}</select></label>
        <label class="chk"><input type="checkbox" data-bool="resumeLast"${s.resumeLast ? ' checked' : ''} /> ${tr('إظهار زر متابعة القراءة')}</label>
      </div>
      <div class="card"><h2>${tr('التلاوة')}</h2>
        <label>${tr('تكرار كل آية')} <select data-set="ayahRepeat">${opts([[1, tr('مرة واحدة')], [2, tr('مرتان')], [3, tr('{n} مرات', { n: 3 })], [5, tr('{n} مرات', { n: 5 })]], s.ayahRepeat)}</select></label>
        <label>${tr('سرعة التلاوة')} <select data-set="playSpeed">${opts([[0.75, '0.75×'], [1, '1×'], [1.25, '1.25×'], [1.5, '1.5×']], s.playSpeed)}</select></label>
        <label class="chk"><input type="checkbox" data-bool="autoNext"${s.autoNext ? ' checked' : ''} /> ${tr('الانتقال تلقائياً إلى السورة التالية')}</label>
      </div>
      <div class="card"><h2>${tr('الإشارات المرجعية')}</h2>
        <div>${tr('عدد الآيات المحفوظة')}: <b id="bm-count">${getBookmarks().length}</b></div>
        <button data-act="clear-bookmarks">${tr('حذف كل الإشارات')}</button>
      </div>`;
  }

  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.pref) {
      const p = loadPrefs();
      p[el.dataset.pref] = el.value;
      savePrefs(p);
      onChange('quran');
    } else if (el.dataset.set) {
      setSetting(el.dataset.set, Number(el.value));
      onChange(el.dataset.set);
    } else if (el.dataset.bool) {
      setSetting(el.dataset.bool, el.checked);
      onChange(el.dataset.bool);
    }
  });

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    if (b.dataset.act === 'back') onBack?.();
    else if (b.dataset.act === 'clear-bookmarks') {
      clearBookmarks();
      render();
      onChange('quran');
    }
  });

  render();
  deps.listTranslations?.().then((found) => { list = [...found].sort((a, b) => a.lang.localeCompare(b.lang)); render(); }).catch(() => {});
  return { render };
}
