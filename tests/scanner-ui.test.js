import { describe, it, expect, vi } from 'vitest';
import { mountScanner } from '../src/ui/scanner.js';

const flush = () => new Promise((r) => setTimeout(r, 0));
const product = { barcode: '3017620422003', name: 'Nutella', brand: 'Ferrero', quantity: '400 g', image: 'javascript:x', ingredientsText: 'sugar, gelatin', ingredientsTags: ['en:sugar', 'en:gelatin'], additivesTags: [], labelsTags: [], nutriscore: 'e', nova: 4, nutrientLevels: { sugars: 'high' }, nutriments: {}, allergens: ['en:milk'] };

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
    expect(root.textContent).toContain('مشتبه به');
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
