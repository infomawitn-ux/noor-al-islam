import { t } from './i18n.js';
// Advisory only: a reading of the ingredient list recorded in Open Food Facts, never a religious ruling.
// It says "not halal" only for what it finds, and says nothing when it cannot read the list.

// languages whose words are listed below
const READABLE = new Set(['ar', 'en', 'fr', 'it', 'es', 'de', 'nl', 'pt', 'tr']);

// lower case without accents or Arabic vowel marks, so one spelling matches all
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').replace(/œ/g, 'oe').replace(/_/g, '');

// whole words; Arabic words may carry "and" / "the" in front
const words = (...list) => new RegExp(`(?<![\\p{L}])(?:و)?(?:ال)?(?:${list.join('|')})(?![\\p{L}])`, 'u');
const ANY = '\\p{L}*';

const PORK = words("pork", "pig", "pigs", "swine", "lard", "lards", "lardons?", "bacon", "ham", "pepperoni", "porc", "porcs", "porcine?", "saindoux", "jambons?", "couennes?",
  "maiale", "suin[oaie]", "strutto", "lardo", "prosciutto", "pancetta", "guanciale", "cotenn[ae]", "speck", "cerdo", "porcino", "tocino", "jamon", "panceta",
  "porco", "suina", "toucinho", "banha", "presunto", `schwein${ANY}`, "schinken", `varken${ANY}`, "reuzel", "spek", `domuz${ANY}`, `خنزير${ANY}`);
const ALCOHOL = words("alcohol", "ethanol", "alcool", "alcol", "alkohol", "wine", "vin", "vino", "vinho", "wein", "wijn", "beer", "biere", "birra", "cerveza", "cerveja", "bier",
  "rum", "rhum", "whisky", "whiskey", "brandy", "liqueur", "liquore", "licor", "vodka", "cognac", "grappa", "sherry", "champagne", "prosecco", "gin", "tequila", "mirin", "kirsch", "kirschwasser", "calvados", "armagnac", "absinthe", "eau[- ]de[- ]vie", "weinbrand", "branntwein", "rotwein", "wei(?:ß|ss)wein", "e ?1510", "marsala", "sarap", "خمر", "كحول", "نبيذ");
const BLOOD = words("blood", "sang", "sangue", "sangre", `blut${ANY}`, "دم");
const MEAT = words("meat", "meats", "chicken", "poultry", "beef", "veal", "lamb", "mutton", "turkey", "duck", "sausages?", "viandes?", "poulet", "volaille", "boeuf", "veau", "agneau", "dinde", "canard",
  "carne", "carni", "pollo", "manzo", "bovino", "vitello", "agnello", "tacchino", "anatra", "salsiccia", "ternera", "vacuno", "cordero", "pavo", "pato",
  "frango", "galinha", "bovina", "borrego", `huhn${ANY}`, `hahnchen${ANY}`, `huhnchen${ANY}`, `geflugel${ANY}`, `rind${ANY}`, `kalb${ANY}`, `lamm${ANY}`, `pute${ANY}`, `truthahn${ANY}`,
  `(?!frucht)${ANY}fleisch`, `kip${ANY}`, `rund[a-z]+`, "lam", "kalkoen", `${ANY}vlees`, "tavuk", "dana", "sigir", "kuzu", "hindi",
  "دجاج", `لحم${ANY}`, `لحوم${ANY}`, "بقر[يه]?", "غنم", "ضان", "عجل", "دواجن");
const HALAL = words("halal", "helal", "حلال");
const NOT_HALAL = /non[- ]?halal|not halal|pas halal|غير حلال/u;
const UNKNOWN_SOURCE = words(`gelatin${ANY}`, `jelatin${ANY}`, "gelatine", "rennet", "presure", "caglio", "cuajo", "coalho", "stremsel", "animal fats?", "graisses? animales?", "grass[oi] animal[ei]",
  "grasas? animales?", "tierische[sn]? fett", "dierlijke? vet(?:ten)?", "دهون حيوانيه", "دهون حيوانية", "شحم حيواني", "جيلاتين", "انفحه", "انفحة");

const INSECTS = [
  ['الجدجد (صرصور الحقل)', words("acheta", "domesticus", "crickets?", "grillons?", "grilli", "grillen", "hausgrille", "krekels?", "جدجد", "صرصور")],
  ['دودة الدقيق أو خنفساء الدقيق', words("tenebrio", "molitor", "alphitobius", "diaperinus", `mealworms?`, "vers? de farine", "tenebrion", "tarm[ae] della farina", "larv[ae] della farina", "gusanos? de la harina", `mehlwurm${ANY}`, `mehlwurmer`, `meelworm${ANY}`, "دوده الدقيق", "دودة الدقيق")],
  ['الجراد', words("locusta", "locusts?", "criquet migrateur", "cavallett[ae]", "saltamontes", `heuschrecke${ANY}`, "sprinkhaan", "جراد")],
  ['القرمز (E120)', words("carmine", "carmin", "cochineal", "cochenille", "cocciniglia", "cochinilla", "karmin", "e ?120")],
  ['اللك (E904)', words("shellac", "gomme[- ]laque", "gommalacca", "goma laca", "schellack", "e ?904")],
  ['حشرات', words(`insect${ANY}`, `insekt${ANY}`, "insetti", "insetto", "insecte?s?", "حشرات", "حشره", "حشرة", "criquets?")],
];

const PORK_TAG = /^en:(pork|pork-meat|pig|lard|bacon|ham|pork-fat|pork-gelatin|swine|salami-pork|pork-sausage)(-|$)/;
const ALCOHOL_TAG = /^en:(alcohol|ethanol|wine|beer|rum|whisky|whiskey|brandy|liqueur|vodka|sake|cognac|red-wine|white-wine|spirit)$/;
const BLOOD_TAG = /^en:(blood|blood-plasma)$/;
const MEAT_CATEGORY = /^en:(meats|poultries|chickens|turkeys|beef|sausages|hams|salami|prepared-meats|chicken-preparations)$/;

const DOUBT_E = new Set(['e441', 'e470', 'e470a', 'e470b', 'e471', 'e472a', 'e472b', 'e472c', 'e472e', 'e473', 'e474', 'e475', 'e476', 'e477', 'e478', 'e479b', 'e481', 'e482', 'e483', 'e491', 'e492', 'e493', 'e494', 'e495', 'e542', 'e631', 'e627', 'e920', 'e422', 'e913']);

// A drink's name used for a flavouring, or a drink sold as alcohol-free: the list does not settle it.
const UNSETTLED = /(?:aromes?|aroma|flavou?r(?:ing)?)(?: de| di)? (?:rhum|rum|ron|whisky|amaretto)(?![\p{L}])|(?:rhum|rum|whisky) (?:flavou?r(?:ing)?|aroma)|(?:biere|beer|birra|cerveza|cerveja|vin|wine|vino) (?:sans alcool|analcolic[ao]|sin alcohol|sem alcool)|(?:non[- ]?alcoholic|alcohol[- ]free) (?:beer|wine)|alkoholfreie[sn]? (?:bier|wein)/gu;

// phrases that only look like something forbidden
function clean(text) {
  return text
    .replace(UNSETTLED, ' ')
    .replace(/(?:sherry|champagne|prosecco|marsala) vinegar|(?:vinaigre de|aceto di|vinagre de) (?:champagne|sherry|prosecco|marsala)/g, ' vinegar ')
    // yeast grown for beer, vinegar made from alcohol, cocoa mass and chemical "alcohols" are not drink
    .replace(/lievito di birra|levure de biere|levadura de cerveza|levedura de cerveja|beer yeast|brewer.?s yeast/g, ' yeast ')
    .replace(/(?:vinaigre d.|aceto di |vinagre de )(?:alcool|alcol|alcohol)|(?:alcohol|spirit) vinegar|خل (?:ال)?كحول/g, ' vinegar ')
    .replace(/(?:cocoa|cacao) (?:liquor|liqueur)|(?:licor|liqueur|liquore) (?:de|di) (?:cacao|cacau)/g, ' cocoa ')
    .replace(/(?:polyvinyl|sugar|cetyl|stearyl|cetostearyl) alcohol|alcool (?:polyvinylique|cetylique|stearylique)|(?:alcol|alcohol) polivinilico|(?:ginger|root) beer/g, ' ')
    .replace(/(?:aceto di|vinaigre de|vinagre de) (?:vino|vinho|vin)(?: (?:bianco|rosso|blanc|rouge|blanco|tinto))?/g, ' vinegar ')
    .replace(/(?:white |red )?wine vinegar|weinessig|wijnazijn|خل (?:ال)?(?:نبيذ|خمر)/g, ' vinegar ')
    .replace(/locust bean(?: gum)?/g, ' carob ')
    .replace(/(?:fish|poisson) gelatine?|gelatine? de (?:poisson|pescado|peixe)|gelatina di pesce|gelatina de (?:pescado|peixe)|fischgelatine|جيلاتين (?:ال)?(?:سمك|سمكي)/g, ' fish ')
    .replace(/(?:turkey|beef|chicken|veal) (?:ham|bacon|salami|pepperoni)/g, ' meat ')
    .replace(/(?:jambon|bacon) de (?:dinde|poulet|boeuf)|(?:prosciutto|pancetta)(?: cotto)? di (?:tacchino|pollo|manzo)/g, ' meat ')
    .replace(/(?<![\p{L}])(?:sans|senza|sin|sem|ohne|zonder|without|free from|no|بدون|خالي من|خال من) (?:de |d.)?(?:porc|pork|maiale|cerdo|porco|alcool|alcohol|alcol|alkohol|خنزير|كحول)/gu, ' ')
    .replace(/(?:pork|alcohol)[- ]free|alkoholfrei/g, ' ');
}

export function assessHalal(p) {
  const tags = (p.ingredientsTags || []).filter((x) => !/vinegar|fish-gelatin/.test(x));
  const adds = (p.additivesTags || []).map((a) => a.replace(/^en:/, ''));
  const raw = norm(p.ingredientsText);
  const text = clean(raw);
  const tagText = clean(tags.map((x) => x.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ')).join(', '));
  const all = `${text} , ${tagText} , ${adds.join(', ')}`;
  const has = (re) => re.test(text) || re.test(tagText);
  const reasons = [];
  const add = (why) => { if (!reasons.includes(why)) reasons.push(why); };

  if (tags.some((x) => PORK_TAG.test(x)) || has(PORK)) add(t('لحم الخنزير أو شحمه أو مشتقاته'));
  if (tags.some((x) => ALCOHOL_TAG.test(x)) || has(ALCOHOL) || adds.includes('e1510')) add(t('كحول'));
  if (tags.some((x) => BLOOD_TAG.test(x)) || has(BLOOD)) add(t('دم'));
  const forbidden = reasons.length > 0;

  const insects = INSECTS.filter(([, re]) => re.test(all)).map(([name]) => name);
  // "insects" alone adds nothing when a particular one is already named
  const named = insects.length > 1 ? insects.filter((n) => n !== 'حشرات') : insects;

  const halalLabel = (p.labelsTags || []).some((l) => /(^|:)halal$/.test(l));
  const saysHalal = halalLabel || (HALAL.test(raw) && !NOT_HALAL.test(raw));
  const plant = (p.labelsTags || []).some((l) => /^en:(vegan|vegetarian)$/.test(l));
  const meat = !plant && (has(MEAT) || (p.categoriesTags || []).some((c) => MEAT_CATEGORY.test(c)));
  // the recorded list is sometimes another product's: a name that says meat is not passed over
  const name = clean(norm(p.name));
  const namedMeat = !forbidden && !meat && !plant && !saysHalal && (MEAT.test(name) || PORK.test(name));
  const unproven = (has(UNKNOWN_SOURCE) || adds.some((a) => DOUBT_E.has(a)));
  if (!forbidden && unproven) {
    if (has(UNKNOWN_SOURCE)) add(t('جيلاتين أو إنفحة أو دهن حيواني (مصدره غير مذكور)'));
    for (const a of adds) if (DOUBT_E.has(a)) add(t('مضاف {e} قد يكون مصدره حيوانياً', { e: a.toUpperCase() }));
  }

  if (namedMeat) add(t('اسم المنتج يذكر لحماً لا يظهر في قائمة المكونات'));

  UNSETTLED.lastIndex = 0;
  const unsettled = !forbidden && UNSETTLED.test(raw);
  if (unsettled) add(t('نكهة باسم مشروب كحولي، أو مشروب يُذكر أنه بلا كحول'));

  const listed = raw.trim().length > 0 || tags.length > 0;
  // another language or alphabet may hide what we look for
  const readable = listed && READABLE.has(p.lang) && !/(?![\p{Script=Latin}\p{Script=Arabic}])\p{L}/u.test(raw);

  let level;
  if (forbidden) level = 'haram';
  else if (meat && !saysHalal) level = 'meat';
  else if (unproven || namedMeat || unsettled) level = 'doubtful';
  else if (named.length) level = 'insect';
  else if (!readable) level = 'unknown';
  else level = 'ok';
  return { level, reasons, insects: named.map((n) => t(n)), readable, halalLabel };
}

export const HALAL_TEXT = {
  haram: 'بحسب قائمة المكونات المسجَّلة، هذا المنتج مصنَّف: غير حلال',
  meat: 'لا يُذكر دليل على أن اللحم مذبوح على الطريقة الإسلامية. لا يتحمّل التطبيق مسؤولية الحكم على هذا المنتج.',
  doubtful: 'لا يُذكر دليل على مصدر بعض المكونات. لا يتحمّل التطبيق مسؤولية الحكم على هذا المنتج.',
  insect: 'يحتوي على مكوّن من الحشرات. لا نصنّفه، فاسأل أهل العلم.',
  ok: 'حسب ما ذُكر وتبيّن في قائمة مكونات المنتج، قد اتضح أن هذا المنتج مصنَّف (حلال)',
  unknown: 'لا نستطيع الحكم: لا توجد قائمة مكونات بلغة يفهمها التطبيق.',
};
