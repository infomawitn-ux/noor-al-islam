import { t } from './i18n.js';
const ALLERGENS = { milk: 'الحليب', nuts: 'المكسرات', peanuts: 'الفول السوداني', gluten: 'الغلوتين', soybeans: 'الصويا', eggs: 'البيض', fish: 'السمك', crustaceans: 'القشريات', sesame: 'السمسم', celery: 'الكرفس', mustard: 'الخردل', lupin: 'الترمس', molluscs: 'الرخويات', 'sulphur-dioxide-and-sulphites': 'الكبريتيت' };
export const ALLERGEN_KEYS = Object.entries(ALLERGENS);
// Allergen keys a product declares (en:milk -> milk).
export const allergenKeys = (p) => (p.allergens || []).map((a) => a.replace(/^en:/, ''));
const NUTR = { sugars: 'السكر', fat: 'الدهون', 'saturated-fat': 'الدهون المشبعة', salt: 'الملح' };

export function assessHealth(p) {
  const pros = [];
  const cons = [];
  const lv = p.nutrientLevels || {};
  for (const [k, ar] of Object.entries(NUTR)) {
    if (lv[k] === 'high') cons.push(t('{x} مرتفع', { x: t(ar) }));
    else if (lv[k] === 'low') pros.push(t('{x} منخفض', { x: t(ar) }));
  }
  const n = p.nutriments || {};
  if (n.fiber_100g >= 3) pros.push(t('غني بالألياف'));
  if (n.proteins_100g >= 10) pros.push(t('غني بالبروتين'));
  if (p.nova === 4) cons.push(t('منتج فائق التصنيع (مصنّع جداً)'));
  if (p.nova === 1) pros.push(t('غذاء غير مصنّع أو قليل التصنيع'));
  if (p.nutriscore === 'a' || p.nutriscore === 'b') pros.push(t('تقييم تغذوي جيد (Nutri-Score {g})', { g: p.nutriscore.toUpperCase() }));
  if (p.nutriscore === 'd' || p.nutriscore === 'e') cons.push(t('تقييم تغذوي ضعيف (Nutri-Score {g})', { g: p.nutriscore.toUpperCase() }));
  const allergens = (p.allergens || []).map((a) => { const k = a.replace(/^en:/, ''); return ALLERGENS[k] ? t(ALLERGENS[k]) : k; });
  let advice;
  if (!pros.length && !cons.length) advice = [t('لا تتوفر بيانات غذائية كافية لتقييم هذا المنتج.')];
  else if (cons.length >= 3) advice = [t('يُفضَّل أن يكون تناوله قليلاً ونادراً، وليس يومياً.')];
  else if (cons.length) advice = [t('لا بأس به باعتدال، انتبه للنقاط المذكورة.')];
  else advice = [t('خيار جيد، ومع ذلك التنوع في الغذاء هو الأفضل.')];
  advice.push(t('هذا تقييم آلي عام وليس نصيحة طبية؛ استشر طبيبك إن كان لديك مرض أو حساسية.'));
  return { pros, cons, allergens, advice };
}
