import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mountQuran } from '../src/ui/quran.js';
import { mini } from './fixtures/mini-quran.js';

function setup(extra = {}) {
  localStorage.clear();
  const root = document.createElement('div');
  const player = { playRange: vi.fn(), stop: vi.fn() };
  const fetchTafsir = vi.fn().mockResolvedValue('شرح الآية');
  mountQuran(root, { quran: mini, player, fetchTafsir, ...extra });
  return { root, player, fetchTafsir };
}
const click = (root, sel) => root.querySelector(sel).click();

describe('quran ui', () => {
  it('lists surahs and opens one with separate ayahs', () => {
    const { root } = setup();
    expect(root.querySelectorAll('.surah-row')).toHaveLength(2);
    click(root, '.surah-row[data-n="1"]');
    expect(root.querySelectorAll('.ayah')).toHaveLength(3);
    expect(root.querySelectorAll('button[data-act="play"]')).toHaveLength(3);
  });
  it('plays a single ayah with chosen reciter', () => {
    const { root, player } = setup();
    click(root, '.surah-row[data-n="1"]');
    click(root, 'button[data-act="play"][data-g="2"]');
    expect(player.playRange).toHaveBeenCalledWith('ar.alafasy', 2, 2, expect.any(Function));
  });
  it('plays whole surah ayah by ayah', () => {
    const { root, player } = setup();
    click(root, '.surah-row[data-n="2"]');
    click(root, 'button[data-act="play-range"]');
    expect(player.playRange).toHaveBeenCalledWith('ar.alafasy', 4, 5, expect.any(Function));
  });
  it('search shows matches and empty state', () => {
    const { root } = setup();
    const f = root.querySelector('form[data-form="search"]');
    f.querySelector('input[name=q]').value = 'الرحمن'; f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(root.querySelectorAll('.ayah')).toHaveLength(2);
    const f2 = root.querySelector('form[data-form="search"]');
    f2.querySelector('input[name=q]').value = 'ززز'; f2.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(root.textContent).toContain('لا نتائج');
  });
  it('mushaf page view shows page ayahs and navigates', () => {
    const { root } = setup();
    click(root, 'button[data-act="mushaf"]');
    expect(root.querySelectorAll('.ayah')).toHaveLength(3);
    click(root, 'button[data-act="page"][data-p="2"]');
    expect(root.querySelectorAll('.ayah')).toHaveLength(1);
  });
  it('tafsir loads on demand and shows text; failure shows message', async () => {
    const { root, fetchTafsir } = setup();
    click(root, '.surah-row[data-n="1"]');
    click(root, 'button[data-act="tafsir"][data-g="1"]');
    await vi.waitFor(() => expect(root.querySelector('#tafsir-1').textContent).toBe('شرح الآية'));
    expect(fetchTafsir).toHaveBeenCalledWith(1, 'ar.muyassar');
    fetchTafsir.mockRejectedValue(new Error('التفسير غير متاح بدون اتصال'));
    click(root, 'button[data-act="tafsir"][data-g="2"]');
    await vi.waitFor(() => expect(root.querySelector('#tafsir-2').textContent).toContain('غير متاح'));
  });
  it('remembers reciter choice', () => {
    const { root } = setup();
    const sel = root.querySelector('select[data-pref="reciter"]');
    sel.value = 'ar.husary'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(JSON.parse(localStorage.getItem('rf:prefs')).reciter).toBe('ar.husary');
  });
});
