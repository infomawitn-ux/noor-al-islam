import { t } from './i18n.js';
// Advisory only: a heuristic over Open Food Facts data, never a religious ruling.
const HARAM_TAGS = [
  [/^en:(pork|pork-meat|pig|lard|bacon|ham|pork-fat|pork-gelatin|swine|salami-pork|pork-sausage|pepperoni)\b/, 'لحم الخنزير أو مشتقاته'],
  [/^en:(alcohol|ethanol|wine|beer|rum|whisky|whiskey|brandy|liqueur|vodka|sake|cognac|red-wine|white-wine|spirit)\b/, 'كحول'],
  [/^en:(blood|blood-plasma)\b/, 'دم'],
];
const DOUBT_TAGS = [
  [/^en:(gelatin|gelatine|beef-gelatin|fish-gelatin)\b/, 'جيلاتين (مصدره غير معروف: قد يكون من الخنزير أو من ذبيحة غير شرعية)'],
  [/^en:(rennet|animal-rennet)\b/, 'إنفحة (قد تكون حيوانية غير مذكاة)'],
  [/^en:(carmine|cochineal)\b/, 'صبغة قرمزية (E120) من حشرات'],
  [/^en:(l-cysteine|cysteine|shellac)\b/, 'مادة قد تكون من مصدر حيواني'],
  [/^en:(glycerin|glycerol|mono-and-diglycerides|emulsifier)\b/, 'مستحلب/جلسرين (مصدره قد يكون حيوانياً)'],
  [/^en:(vanilla-extract|natural-flavouring|flavouring)\b/, null],
];
const DOUBT_E = new Set(['e120', 'e441', 'e470', 'e470a', 'e470b', 'e471', 'e472a', 'e472b', 'e472c', 'e472e', 'e473', 'e474', 'e475', 'e476', 'e477', 'e478', 'e479b', 'e481', 'e482', 'e483', 'e491', 'e492', 'e493', 'e494', 'e495', 'e542', 'e631', 'e627', 'e904', 'e920', 'e422', 'e913']);
const TEXT_HARAM = /\b(pork|porc|lard|bacon|jambon|ham|saindoux|schweinefleisch|alcohol|alcool|wine|vin|rum|rhum|beer|bière|biere|whisky|whiskey|brandy|liqueur|vodka)\b|خنزير|كحول|نبيذ|خمر/i;
const TEXT_DOUBT = /\b(gelatin|gelatine|gélatine|carmine|carmin|rennet|présure|presure)\b|جيلاتين/i;

export function assessHalal(p) {
  const tags = p.ingredientsTags || [];
  const adds = (p.additivesTags || []).map((a) => a.replace(/^en:/, ''));
  const reasons = [];
  let haram = false;
  let doubt = false;
  for (const tag of tags) {
    for (const [re, why] of HARAM_TAGS) if (re.test(tag)) { haram = true; if (why && !reasons.includes(t(why))) reasons.push(t(why)); }
    for (const [re, why] of DOUBT_TAGS) if (re.test(tag) && why) { doubt = true; if (!reasons.includes(t(why))) reasons.push(t(why)); }
  }
  for (const a of adds) if (DOUBT_E.has(a)) { doubt = true; const w = t('مضاف {e} قد يكون مصدره حيوانياً', { e: a.toUpperCase() }); if (!reasons.includes(w)) reasons.push(w); }
  const text = p.ingredientsText || '';
  if (TEXT_HARAM.test(text)) { haram = true; if (!reasons.includes(t('ورد في المكونات ما يدل على خنزير أو كحول'))) reasons.push(t('ورد في المكونات ما يدل على خنزير أو كحول')); }
  if (TEXT_DOUBT.test(text)) { doubt = true; if (!reasons.some((r) => r.startsWith(t('جيلاتين')))) reasons.push(t('جيلاتين أو مادة مشابهة (مصدرها غير معروف)')); }
  const halalLabel = (p.labelsTags || []).some((l) => /(^|:)halal$/.test(l));
  const hasData = tags.length > 0 || adds.length > 0 || text.trim().length > 0;
  let level;
  if (haram) level = 'haram';
  else if (doubt) level = 'doubtful';
  else if (!hasData) level = 'unknown';
  else level = 'ok';
  return { level, reasons, halalLabel };
}

export const HALAL_TEXT = {
  haram: 'غير حلال',
  doubtful: 'مشتبه به',
  ok: 'ظاهره حلال',
  unknown: 'لا بيانات كافية',
};
