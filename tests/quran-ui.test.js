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
    expect(player.playRange).toHaveBeenCalledWith('ar.alafasy', 2, 2, expect.any(Function), expect.any(Object));
  });
  it('plays whole surah ayah by ayah', () => {
    const { root, player } = setup();
    click(root, '.surah-row[data-n="2"]');
    click(root, 'button[data-act="play-range"]');
    expect(player.playRange).toHaveBeenCalledWith('ar.alafasy', 4, 5, expect.any(Function), expect.any(Object));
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
    await vi.waitFor(() => expect(root.querySelector('#tafsir-1 .tafsir-text').textContent).toBe('شرح الآية'));
    expect(fetchTafsir).toHaveBeenCalledWith(expect.objectContaining({ global: 1 }), 'muyassar');
    fetchTafsir.mockRejectedValue(new Error('التفسير غير متاح بدون اتصال'));
    click(root, 'button[data-act="tafsir"][data-g="2"]');
    await vi.waitFor(() => expect(root.querySelector('#tafsir-2').textContent).toContain('غير متاح'));
  });
});

describe('tafsir by school', () => {
  it('shows one school at a time and remembers the choice', async () => {
    const { root, fetchTafsir } = setup({});
    click(root, '.surah-row[data-n="1"]');
    click(root, 'button[data-act="tafsir"][data-g="1"]');
    expect(root.querySelectorAll('#tafsir-1 button[data-act="school"]')).toHaveLength(5);
    click(root, '#tafsir-1 button[data-school="hanafi"]');
    await vi.waitFor(() => expect(fetchTafsir).toHaveBeenLastCalledWith(expect.objectContaining({ global: 1 }), 'hanafi'));
    expect(root.querySelectorAll('#tafsir-1 .tafsir-text')).toHaveLength(1);
    expect(root.querySelector('#tafsir-1').textContent).toContain('النسفي');
    expect(JSON.parse(localStorage.getItem('rf:prefs')).tafsir).toBe('hanafi');
  });
});
