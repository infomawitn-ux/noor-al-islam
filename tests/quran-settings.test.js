import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountQuran } from '../src/ui/quran.js';
import { mountQuranSettings } from '../src/ui/quran-settings.js';
import { getSettings, setSetting } from '../src/lib/settings.js';
import { getBookmarks, toggleBookmark, getLastRead, clearBookmarks } from '../src/lib/bookmarks.js';
import { ayahByGlobal } from '../src/lib/quran.js';
import { createPlayer } from '../src/lib/audio.js';
import { mini } from './fixtures/mini-quran.js';

const change = (el, value) => { if (value !== undefined) el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); };
const click = (root, sel) => root.querySelector(sel).click();

function quranSetup() {
  const root = document.createElement('div');
  const player = { playRange: vi.fn(), stop: vi.fn() };
  mountQuran(root, { quran: mini, player, fetchTafsir: vi.fn() });
  return { root, player };
}

describe('quran settings screen', () => {
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = ''; });

  function setup() {
    const root = document.createElement('div');
    const onChange = vi.fn(); const onBack = vi.fn();
    mountQuranSettings(root, { getSettings, setSetting, onChange, onBack });
    return { root, onChange, onBack };
  }

  it('saves reciter and tafsir where the quran screen reads them', () => {
    const { root, onChange } = setup();
    change(root.querySelector('[data-pref=reciter]'), 'ar.husary');
    change(root.querySelector('[data-pref=tafsir]'), 'ar.jalalayn');
    expect(JSON.parse(localStorage.getItem('rf:prefs'))).toMatchObject({ reciter: 'ar.husary', tafsir: 'ar.jalalayn' });
    expect(onChange).toHaveBeenCalledWith('quran');
  });
  it('repeat, speed, font size are numeric; auto-next and resume are switches', () => {
    const { root } = setup();
    change(root.querySelector('[data-set=ayahRepeat]'), '3');
    change(root.querySelector('[data-set=playSpeed]'), '1.25');
    change(root.querySelector('[data-set=ayahSize]'), '1.7');
    const box = root.querySelector('[data-bool=autoNext]'); box.checked = true; change(box);
    const res = root.querySelector('[data-bool=resumeLast]'); res.checked = false; change(res);
    expect(getSettings()).toMatchObject({ ayahRepeat: 3, playSpeed: 1.25, ayahSize: 1.7, autoNext: true, resumeLast: false });
  });
  it('shows and clears the bookmark count; back calls onBack', () => {
    toggleBookmark(2); toggleBookmark(5);
    const { root, onBack } = setup();
    expect(root.querySelector('#bm-count').textContent).toBe('2');
    click(root, '[data-act=clear-bookmarks]');
    expect(getBookmarks()).toEqual([]);
    expect(root.querySelector('#bm-count').textContent).toBe('0');
    click(root, '[data-act=back]');
    expect(onBack).toHaveBeenCalled();
  });
});

describe('quran reading features', () => {
  beforeEach(() => localStorage.clear());

  it('toggles bookmarks (sorted, persistent) and finds the ayah by number', () => {
    expect(toggleBookmark(5)).toBe(true);
    toggleBookmark(2);
    expect(getBookmarks()).toEqual([2, 5]);
    expect(toggleBookmark(5)).toBe(false);
    expect(getBookmarks()).toEqual([2]);
    expect(ayahByGlobal(mini, 4)).toMatchObject({ global: 4, surah: 2, numberInSurah: 1 });
    expect(ayahByGlobal(mini, 99)).toBeNull();
    clearBookmarks();
  });
  it('the star button saves a bookmark and the bookmarks view lists it', () => {
    const { root } = quranSetup();
    click(root, '.surah-row[data-n="1"]');
    click(root, 'button[data-act="bookmark"][data-g="2"]');
    expect(root.querySelector('button[data-act="bookmark"][data-g="2"]').textContent).toBe('★');
    click(root, 'button[data-act="back"]');
    click(root, 'button[data-act="bookmarks"]');
    expect(root.querySelectorAll('.ayah')).toHaveLength(1);
  });
  it('remembers the last place and offers to continue, unless switched off', () => {
    let { root } = quranSetup();
    expect(root.querySelector('[data-act=resume]')).toBeNull();
    click(root, '.surah-row[data-n="2"]');
    expect(getLastRead()).toEqual({ type: 'surah', n: 2 });
    ({ root } = quranSetup());
    click(root, '[data-act=resume]');
    expect(root.querySelectorAll('.ayah')).toHaveLength(2);
    setSetting('resumeLast', false);
    ({ root } = quranSetup());
    expect(root.querySelector('[data-act=resume]')).toBeNull();
  });
  it('has a settings button', () => {
    expect(quranSetup().root.querySelector('[data-act=quran-settings]')).not.toBeNull();
  });
  it('plays with the saved repeat and speed', () => {
    setSetting('ayahRepeat', 2); setSetting('playSpeed', 1.5);
    const { root, player } = quranSetup();
    click(root, '.surah-row[data-n="1"]');
    click(root, 'button[data-act="play"][data-g="2"]');
    expect(player.playRange.mock.calls[0][4]).toEqual({ repeat: 2, rate: 1.5 });
  });
  it('after a whole surah it continues with the next one when switched on', () => {
    setSetting('autoNext', true);
    const { root, player } = quranSetup();
    click(root, '.surah-row[data-n="1"]');
    click(root, 'button[data-act="play-range"]');
    player.playRange.mock.calls[0][3]({ type: 'done' });
    expect(root.querySelectorAll('.ayah')).toHaveLength(2);
    expect(player.playRange).toHaveBeenCalledTimes(2);
    expect(player.playRange.mock.calls[1].slice(1, 3)).toEqual([4, 5]);
  });
  it('does not continue when switched off or after a single ayah', () => {
    const { root, player } = quranSetup();
    click(root, '.surah-row[data-n="1"]');
    click(root, 'button[data-act="play-range"]');
    player.playRange.mock.calls[0][3]({ type: 'done' });
    expect(player.playRange).toHaveBeenCalledTimes(1);
  });
});

describe('player repeat and speed', () => {
  function fake() {
    const a = { listeners: {}, plays: 0, currentTime: 5, src: '', addEventListener(e, f) { this.listeners[e] = f; }, play() { this.plays++; return Promise.resolve(); }, pause() {} };
    return a;
  }
  it('plays each ayah the requested number of times, then moves on, at the chosen speed', () => {
    const a = fake();
    const p = createPlayer(() => a);
    const events = [];
    p.playRange('ar.alafasy', 1, 2, (e) => events.push(e), { repeat: 2, rate: 1.5 });
    expect(a.playbackRate).toBe(1.5);
    a.listeners.ended();
    expect(a.src).toContain('/1.mp3');
    expect(a.currentTime).toBe(0);
    expect(a.plays).toBe(2);
    a.listeners.ended();
    expect(a.src).toContain('/2.mp3');
    a.listeners.ended(); a.listeners.ended();
    expect(events.at(-1)).toEqual({ type: 'done' });
  });
});
