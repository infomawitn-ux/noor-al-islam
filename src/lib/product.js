import { t } from './i18n.js';
import { cacheGet, cacheSet, cacheGetStale } from './cache.js';
import { service } from './services.js';

const FIELDS = 'product_name,brands,lang,ingredients_lc,categories_tags,ingredients_text,ingredients_tags,additives_tags,labels_tags,nutriscore_grade,nova_group,nutrient_levels,nutriments,allergens_tags,image_front_small_url,quantity';

export function cleanBarcode(s) {
  const d = String(s || '').replace(/[\s-]/g, '');
  return /^\d{8,14}$/.test(d) ? d : null;
}

export async function fetchProduct(barcode) {
  const key = `product2:${barcode}`; // entries saved before lack the language and categories
  const hit = cacheGet(key);
  if (hit !== null) return hit === 'none' ? null : hit;
  try {
    const res = await fetch(`${service('products')}/${barcode}.json?fields=${FIELDS}`);
    if (!res.ok && res.status !== 404) throw new Error('http ' + res.status);
    const j = await res.json();
    if (j.status !== 1 || !j.product) { cacheSet(key, 'none', 3600 * 1000); return null; }
    const p = j.product;
    const out = {
      barcode,
      name: p.product_name || t('منتج بلا اسم'),
      brand: p.brands || '',
      quantity: p.quantity || '',
      image: p.image_front_small_url || null,
      ingredientsText: p.ingredients_text || '',
      ingredientsTags: p.ingredients_tags || [],
      additivesTags: p.additives_tags || [],
      labelsTags: p.labels_tags || [],
      categoriesTags: p.categories_tags || [],
      lang: p.ingredients_lc || p.lang || '',
      nutriscore: p.nutriscore_grade && /^[a-e]$/.test(p.nutriscore_grade) ? p.nutriscore_grade : null,
      nova: p.nova_group || null,
      nutrientLevels: p.nutrient_levels || {},
      nutriments: p.nutriments || {},
      allergens: p.allergens_tags || [],
    };
    cacheSet(key, out, 30 * 86400000);
    return out;
  } catch {
    const stale = cacheGetStale(key);
    if (stale && stale !== 'none') return stale;
    throw new Error(t('تعذر جلب المنتج. تحقق من الاتصال بالإنترنت.'));
  }
}
