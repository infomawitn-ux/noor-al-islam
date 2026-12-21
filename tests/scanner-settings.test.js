import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mountScanner } from '../src/ui/scanner.js';
import { mountScannerSettings } from '../src/ui/scanner-settings.js';
import { getSettings, setSetting } from '../src/lib/settings.js';
import { getHistory, addHistory, clearHistory } from '../src/lib/scanhistory.js';

const flush = () => new Promise((r) => setTimeout(r, 0));
const change = (el) => el.dispatchEvent(new Event('change', { bubbles: true }));
const product = { barcode: '3017620422003', name: 'Nutella', brand: 'Ferrero', quantity: '400 g', image: 'https://x/y.jpg', ingredientsText: 'sugar, gelatin', ingredientsTags: ['en:sugar', 'en:gelatin'], additivesTags: [], labelsTags: [], nutriscore: 'e', nova: 4, nutrientLevels: { sugars: 'high' }, nutriments: {}, allergens: ['en:milk', 'en:nuts'] };

function scanner(extra = {}) {
  const root = document.createElement('div');
  const deps = { fetchProduct: vi.fn().mockResolvedValue(product), startCamera: null, ...extra };
  mountScanner(root, deps);
  return { root, deps };
}
async function search(root) {
  root.querySelector('input[name=code]').value = '3017620422003';
  root.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  await flush(); await flush();
}

describe('product settings screen', () => {
  beforeEach(() => localStorage.clear());
  it('saves switches and the allergen watch-list', () => {
    const root = document.createElement('div');
    const onChange = vi.fn(); const onBack = vi.fn();
    mountScannerSettings(root, { getSettings, setSetting, onChange, onBack });
    for (const k of ['scanHalal', 'scanImage']) { const b = root.querySelector(`[data-bool=${k}]`); b.checked = false; change(b); }
    for (const k of ['milk', 'gluten']) { const b = root.querySelector(`[data-allergen=${k}]`); b.checked = true; change(b); }
    const g = root.querySelector('[data-allergen=gluten]'); g.checked = false; change(g);
    expect(getSettings()).toMatchObject({ scanHalal: false, scanImage: false, scanAllergens: ['milk'] });
    root.querySelector('[data-act=back]').click();
    expect(onBack).toHaveBeenCalled();
  });
  it('clears the history', () => {
    addHistory(product, 'doubtful');
    const root = document.createElement('div');
    mountScannerSettings(root, { getSettings, setSetting, onChange: vi.fn() });
    expect(root.querySelector('#hist-count').textContent).toBe('1');
    root.querySelector('[data-act=clear-history]').click();
    expect(getHistory()).toEqual([]);
    expect(root.querySelector('#hist-count').textContent).toBe('0');
  });
  it('hides the auto-camera option when there is no camera', () => {
    const root = document.createElement('div');
    mountScannerSettings(root, { getSettings, setSetting, onChange: vi.fn(), cameraAvailable: false });
    expect(root.querySelector('[data-bool=scanAutoCamera]')).toBeNull();
  });
});

describe('scanner uses its settings', () => {
  beforeEach(() => localStorage.clear());
  it('warns about the allergens I picked, and only those', async () => {
    setSetting('scanAllergens', ['milk', 'gluten']);
    const { root } = scanner(); await search(root);
    expect(root.textContent).toContain('تحذير');
    expect(root.textContent).toContain('الحليب');
    expect(root.textContent).not.toMatch(/تحذير[^]*الغلوتين[^]*مسببات/);
    localStorage.clear();
    const b = scanner(); await search(b.root);
    expect(b.root.textContent).not.toContain('تحذير');
  });
  it('can hide halal, health, ingredients and image', async () => {
    let s = scanner(); await search(s.root);
    expect(s.root.querySelector('img')).not.toBeNull();
    expect(s.root.textContent).toContain('الحلال');
    for (const k of ['scanHalal', 'scanHealth', 'scanIngredients', 'scanImage']) setSetting(k, false);
    s = scanner(); await search(s.root);
    expect(s.root.textContent).toContain('Nutella');
    expect(s.root.querySelector('img')).toBeNull();
    expect(s.root.textContent).not.toContain('الحلال');
    expect(s.root.textContent).not.toContain('الإيجابيات');
    expect(s.root.textContent).not.toContain('المكونات');
  });
  it('keeps a history, lets me search again from it, and respects the switch', async () => {
    const a = scanner(); await search(a.root);
    expect(getHistory()).toHaveLength(1);
    const b = scanner();
    const again = b.root.querySelector('[data-act=again]');
    expect(again).not.toBeNull();
    again.click(); await flush(); await flush();
    expect(b.deps.fetchProduct).toHaveBeenCalledWith('3017620422003');
    expect(getHistory()).toHaveLength(1);
    clearHistory(); setSetting('scanHistory', false);
    const c = scanner(); await search(c.root);
    expect(getHistory()).toEqual([]);
    expect(c.root.querySelector('#scan-history')).toBeNull();
  });
  it('starts the camera by itself when asked', async () => {
    setSetting('scanAutoCamera', true);
    const startCamera = vi.fn().mockResolvedValue(() => {});
    scanner({ startCamera });
    await flush();
    expect(startCamera).toHaveBeenCalled();
  });
  it('has a settings button', () => {
    expect(scanner().root.querySelector('[data-act=scan-settings]')).not.toBeNull();
  });
});
