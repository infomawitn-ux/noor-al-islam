import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { mountAdhkar, dhikrText } from '../src/ui/adhkar.js';

const data = JSON.parse(readFileSync('public/data/adhkar.json', 'utf8'));
const quran = JSON.parse(readFileSync('public/data/quran.json', 'utf8'));
const mk = (hour = 8, vibrate = vi.fn(), day = 24) => {
  const root = document.createElement('div');
  mountAdhkar(root, { data, quran, now: () => new Date(2026, 11, day, hour), vibrate });
  return root;
};
const click = (root, sel) => root.querySelector(sel).click();

describe('adhkar data', () => {
  it('every dhikr has a unique id, a count, a source and a text', () => {
    const items = ['morning', 'evening', 'prayer', 'sleep'].flatMap((k) => data[k]);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    for (const it of items) {
      expect(it.count).toBeGreaterThan(0);
      expect(it.ref).toBeTruthy();
      expect(dhikrText(quran, it).length).toBeGreaterThan(5);
    }
  });
  it('takes the verses from the mushaf', () => {
    expect(dhikrText(quran, { quran: [112, 1, 4] }).split('۝')).toHaveLength(4);
    expect(dhikrText(quran, { quran: [2, 255, 255] })).toBe(quran.ayahs[quran.surahs[1].start + 254][0]);
  });
});

describe('adhkar screen', () => {
  beforeEach(() => localStorage.clear());
  it('opens on the time of day, counts down and remembers until the next day', () => {
    const vibrate = vi.fn();
    const root = mk(8, vibrate);
    expect(root.querySelector('[aria-pressed=true]').dataset.tabId).toBe('morning');
    click(root, '[data-id="m-bism"]');
    expect(root.querySelector('[data-id="m-bism"]').textContent).toBe('2');
    click(root, '[data-id="m-bism"]'); click(root, '[data-id="m-bism"]');
    expect(root.querySelector('[data-id="m-bism"]').disabled).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith(150);
    expect(mk(9).querySelector('[data-id="m-bism"]').textContent).toBe('✓');
    expect(mk(9, vi.fn(), 25).querySelector('[data-id="m-bism"]').textContent).toBe('3');
    expect(mk(18).querySelector('[aria-pressed=true]').dataset.tabId).toBe('evening');
  });
  it('tasbih counts in rounds and keeps the total', () => {
    const vibrate = vi.fn();
    const root = mk(8, vibrate);
    click(root, '[data-tab-id=tasbih]');
    for (let i = 0; i < 34; i++) click(root, '[data-act=bead]');
    expect(vibrate.mock.calls[32][0]).toBe(300);
    expect(root.querySelector('#bead-count').textContent).toBe('1');
    expect(root.querySelector('#bead-total').textContent).toBe('34');
    click(root, '[data-act=bead-reset]');
    expect(root.querySelector('#bead-total').textContent).toBe('0');
  });
});
