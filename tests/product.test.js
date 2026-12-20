import { describe, it, expect, beforeEach, vi } from 'vitest';
import { cleanBarcode, fetchProduct } from '../src/lib/product.js';

describe('product', () => {
  beforeEach(() => localStorage.clear());
  it('cleans barcodes', () => {
    expect(cleanBarcode(' 3017 6204-22003 ')).toBe('3017620422003');
    expect(cleanBarcode('abc')).toBeNull();
    expect(cleanBarcode('123')).toBeNull();
  });
  it('fetches and maps a product, caches it', async () => {
    const body = { status: 1, product: { product_name: 'Nutella', brands: 'Ferrero', ingredients_text: 'sugar', ingredients_tags: ['en:sugar'], additives_tags: ['en:e322'], labels_tags: [], nutriscore_grade: 'e', nova_group: 4, nutrient_levels: { sugars: 'high' }, nutriments: { fiber_100g: 0 }, allergens_tags: ['en:milk'], image_front_small_url: 'https://x/y.jpg', quantity: '400 g' } };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => body }));
    const p = await fetchProduct('3017620422003');
    expect(p).toMatchObject({ barcode: '3017620422003', name: 'Nutella', brand: 'Ferrero', nova: 4, nutriscore: 'e' });
    expect(p.ingredientsTags).toEqual(['en:sugar']);
    await fetchProduct('3017620422003');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('returns null when product not found', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ status: 0 }) }));
    expect(await fetchProduct('0000000000000')).toBeNull();
  });
  it('throws a clear error offline', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));
    await expect(fetchProduct('1111111111111')).rejects.toThrow('تعذر جلب المنتج');
  });
});
