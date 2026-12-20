const ALLERGENS = { milk: 'الحليب', nuts: 'المكسرات', peanuts: 'الفول السوداني', gluten: 'الغلوتين', soybeans: 'الصويا', eggs: 'البيض', fish: 'السمك', crustaceans: 'القشريات', sesame: 'السمسم', celery: 'الكرفس', mustard: 'الخردل', lupin: 'الترمس', molluscs: 'الرخويات', 'sulphur-dioxide-and-sulphites': 'الكبريتيت' };
const NUTR = { sugars: 'السكر', fat: 'الدهون', 'saturated-fat': 'الدهون المشبعة', salt: 'الملح' };

export function assessHealth(p) {
  const pros = [];
  const cons = [];
  const lv = p.nutrientLevels || {};
  for (const [k, ar] of Object.entries(NUTR)) {
    if (lv[k] === 'high') cons.push(`${ar} مرتفع`);
    else if (lv[k] === 'low') pros.push(`${ar} منخفض`);
  }
  const n = p.nutriments || {};
  if (n.fiber_100g >= 3) pros.push('غني بالألياف');
  if (n.proteins_100g >= 10) pros.push('غني بالبروتين');
  if (p.nova === 4) cons.push('منتج فائق التصنيع (مصنّع جداً)');
  if (p.nova === 1) pros.push('غذاء غير مصنّع أو قليل التصنيع');
  if (p.nutriscore === 'a' || p.nutriscore === 'b') pros.push(`تقييم تغذوي جيد (Nutri-Score ${p.nutriscore.toUpperCase()})`);
  if (p.nutriscore === 'd' || p.nutriscore === 'e') cons.push(`تقييم تغذوي ضعيف (Nutri-Score ${p.nutriscore.toUpperCase()})`);
  const allergens = (p.allergens || []).map((a) => ALLERGENS[a.replace(/^en:/, '')] || a.replace(/^en:/, ''));
  let advice;
  if (!pros.length && !cons.length) advice = ['لا تتوفر بيانات غذائية كافية لتقييم هذا المنتج.'];
  else if (cons.length >= 3) advice = ['يُفضَّل أن يكون تناوله قليلاً ونادراً، وليس يومياً.'];
  else if (cons.length) advice = ['لا بأس به باعتدال، انتبه للنقاط المذكورة.'];
  else advice = ['خيار جيد، ومع ذلك التنوع في الغذاء هو الأفضل.'];
  advice.push('هذا تقييم آلي عام وليس نصيحة طبية؛ استشر طبيبك إن كان لديك مرض أو حساسية.');
  return { pros, cons, allergens, advice };
}
