import { describe, it, expect, vi } from 'vitest';
import { mountScanner } from '../src/ui/scanner.js';

const flush = () => new Promise((r) => setTimeout(r, 0));
const product = { barcode: '3017620422003', name: 'Nutella', brand: 'Ferrero', quantity: '400 g', image: 'javascript:x', ingredientsText: 'sugar, gelatin', ingredientsTags: ['en:sugar', 'en:gelatin'], additivesTags: [], labelsTags: [], nutriscore: 'e', nova: 4, nutrientLevels: { sugars: 'high' }, nutriments: {}, allergens: ['en:milk'], lang: 'en' };

function setup(over = {}) {
  const root = document.createElement('div');
  const deps = { fetchProduct: vi.fn().mockResolvedValue(product), startCamera: null, ...over };
  mountScanner(root, deps);
  return { root, deps };
}
const submit = (root, code) => { root.querySelector('input[name=code]').value = code; root.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); };

describe('scanner ui', () => {
  it('shows halal level, pros/cons, advice and disclaimer; blocks bad image url', async () => {
    const { root, deps } = setup(); submit(root, '3017 6204 22003'); await flush(); await flush();
    expect(deps.fetchProduct).toHaveBeenCalledWith('3017620422003');
    expect(root.textContent).toContain('Nutella');
    expect(root.textContent).toContain('لا يُذكر دليل على مصدر بعض المكونات');
    expect(root.textContent).toContain('السكر مرتفع');
    expect(root.textContent).toContain('استشر');
    expect(root.querySelector('img')).toBeNull();
  });
  it('rejects invalid barcode without fetching', async () => {
    const { root, deps } = setup(); submit(root, 'abc'); await flush();
    expect(deps.fetchProduct).not.toHaveBeenCalled();
    expect(root.textContent).toContain('رقم الباركود غير صحيح');
  });
  it('not found and error messages', async () => {
    const a = setup({ fetchProduct: vi.fn().mockResolvedValue(null) }); submit(a.root, '12345678'); await flush(); await flush();
    expect(a.root.textContent).toContain('غير موجود');
    const b = setup({ fetchProduct: vi.fn().mockRejectedValue(new Error('تعذر جلب المنتج. تحقق من الاتصال بالإنترنت.')) }); submit(b.root, '12345678'); await flush(); await flush();
    expect(b.root.textContent).toContain('تعذر جلب المنتج');
  });
  it('camera button hidden when camera unavailable', () => {
    expect(setup().root.querySelector('[data-act=camera]')).toBeNull();
    expect(setup({ startCamera: vi.fn() }).root.querySelector('[data-act=camera]')).not.toBeNull();
  });
});

describe('scanner wording', () => {
  const scan = async (more) => {
    const { root } = setup({ fetchProduct: vi.fn().mockResolvedValue({ ...product, ingredientsTags: [], ...more }) });
    submit(root, '3017620422003'); await flush(); await flush();
    return root.textContent;
  };
  it('gives the owner\'s halal sentence and says no insect is listed', async () => {
    const text = await scan({ ingredientsText: 'sugar, cocoa' });
    expect(text).toContain('حسب ما ذُكر وتبيّن في قائمة مكونات المنتج، قد اتضح أن هذا المنتج مصنَّف (حلال)');
    expect(text).toContain('لم يُذكر أي مكوّن من الحشرات');
  });
  it('never uses the word haram', async () => {
    for (const ingredientsText of ['pork, salt', 'rum, sugar', 'chicken', 'gelatin', 'acheta domesticus', '']) {
      expect(await scan({ ingredientsText })).not.toContain('حرام');
    }
    expect(await scan({ ingredientsText: 'pork, salt' })).toContain('غير حلال');
  });
  it('disclaims meat without a slaughter mention', async () => {
    expect(await scan({ ingredientsText: 'chicken, salt' })).toContain('لا يُذكر دليل على أن اللحم مذبوح على الطريقة الإسلامية');
  });
  it('warns about insects', async () => {
    expect(await scan({ ingredientsText: 'flour, acheta domesticus powder' })).toContain('🪲');
  });
});
