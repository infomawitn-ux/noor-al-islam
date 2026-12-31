import { describe, it, expect } from 'vitest';
import { assessHalal } from '../src/lib/halal.js';

const P = (o) => ({ ingredientsTags: [], additivesTags: [], labelsTags: [], categoriesTags: [], ingredientsText: '', lang: 'en', ...o });

const level = (text, lang, more = {}) => assessHalal(P({ ingredientsText: text, lang, ...more })).level;

describe('halal', () => {
  it('pork is haram', () => {
    const r = assessHalal(P({ ingredientsTags: ['en:sugar', 'en:pork-meat'] }));
    expect(r.level).toBe('haram');
    expect(r.reasons.join(' ')).toContain('لحم الخنزير');
  });
  it('alcohol in text is haram', () => {
    expect(assessHalal(P({ ingredientsText: 'Sucre, vin rouge, arôme' })).level).toBe('haram');
    expect(assessHalal(P({ ingredientsText: 'sugar, rum, cocoa' })).level).toBe('haram');
  });
  it('gelatin and carmine are doubtful', () => {
    expect(assessHalal(P({ ingredientsTags: ['en:gelatin'] })).level).toBe('doubtful');
    expect(assessHalal(P({ additivesTags: ['en:e441'] })).level).toBe('doubtful');
    expect(assessHalal(P({ additivesTags: ['en:e471'] })).level).toBe('doubtful');
  });
  it('clean list is apparently halal; halal label says so', () => {
    expect(assessHalal(P({ ingredientsTags: ['en:sugar', 'en:wheat-flour'] })).level).toBe('ok');
    const r = assessHalal(P({ labelsTags: ['en:halal'], ingredientsTags: ['en:gelatin'] }));
    expect(r.level).toBe('doubtful');
    expect(r.halalLabel).toBe(true);
  });
  it('no ingredient data is unknown', () => expect(assessHalal(P({})).level).toBe('unknown'));
  it('haram beats doubtful and "vinegar"/"wine vinegar" are not flagged by text', () => {
    expect(assessHalal(P({ ingredientsTags: ['en:gelatin', 'en:lard'] })).level).toBe('haram');
    expect(assessHalal(P({ ingredientsText: 'water, vinegar, salt' })).level).toBe('ok');
  });
});

describe('pork is found in the languages of the packet', () => {
  it.each([
    ['it', 'farina di grano, strutto, sale'], ['it', 'carne di maiale, sale'], ['it', 'aromi, prosciutto cotto'],
    ['es', 'manteca de cerdo'], ['fr', 'eau, saindoux, sel'], ['de', 'Schweineschmalz, Salz'], ['de', 'Schweinegelatine'],
    ['nl', 'varkensvlees, zout'], ['pt', 'banha de porco'], ['tr', 'domuz eti'], ['ar', 'دقيق، دهن الخنزير، ملح'],
  ])('%s: %s', (lang, text) => expect(level(text, lang)).toBe('haram'));
  it('is not fooled by "without pork", wine vinegar or turkey ham', () => {
    expect(level('bouillon sans porc, sel', 'fr')).toBe('ok');
    expect(level('pomodoro, aceto di vino, sale', 'it')).toBe('ok');
    expect(level('water, white wine vinegar', 'en', { ingredientsTags: ['en:white-wine-vinegar', 'en:wine-vinegar'] })).toBe('ok');
    expect(level('turkey ham, salt', 'en')).toBe('meat');
  });
});

describe('meat needs a clear mention of Islamic slaughter', () => {
  it.each([
    ['fr', 'poulet 80%, sel'], ['it', 'carne di manzo, sale'], ['de', 'Rindfleisch, Salz'], ['en', 'chicken, salt'], ['ar', 'لحم بقري، ملح'],
  ])('%s: %s', (lang, text) => expect(level(text, lang)).toBe('meat'));
  it('takes the meat category when the list does not say it', () => {
    expect(level('salt, spices', 'en', { categoriesTags: ['en:meats'] })).toBe('meat');
    expect(level('', 'en', { categoriesTags: ['en:sausages'] })).toBe('meat');
  });
  it('accepts it when the packet says halal, not when it says the opposite', () => {
    expect(level('halal chicken, salt', 'en')).toBe('ok');
    expect(level('chicken, salt', 'en', { labelsTags: ['en:halal'] })).toBe('ok');
    expect(level('non halal chicken', 'en')).toBe('meat');
  });
  it('leaves fish, eggs and milk alone', () => {
    expect(level('tuna, egg protein, milk protein, gélatine de poisson', 'fr')).toBe('ok');
  });
});

describe('insects are announced', () => {
  it.each([
    ['fr', 'farine de criquet (Acheta domesticus)'], ['it', 'polvere di larva della farina (Tenebrio molitor)'],
    ['de', 'gefrorene Larven von Alphitobius diaperinus'], ['en', 'locusta migratoria powder'], ['en', 'colour: carmine'],
    ['en', 'glazing agent: shellac'], ['ar', 'مسحوق الجدجد (حشرات)'],
  ])('%s: %s', (lang, text) => {
    const r = assessHalal(P({ ingredientsText: text, lang }));
    expect(r.level).toBe('insect');
    expect(r.insects.length).toBeGreaterThan(0);
  });
  it('reads the additive numbers, and does not take carob for a locust', () => {
    expect(assessHalal(P({ additivesTags: ['en:e120'] })).level).toBe('insect');
    expect(level('sugar, locust bean gum', 'en')).toBe('ok');
  });
});

describe('it does not judge what it cannot read', () => {
  it('a list in another language or script is unknown, unless pork is found', () => {
    expect(level('свинина, соль', 'ru')).toBe('unknown');
    expect(level('mąka, sól', 'pl')).toBe('unknown');
    expect(level('sugar, salt', '')).toBe('unknown');
    expect(level('pork, salt', '')).toBe('haram');
  });
});

describe('the name on the packet is read too', () => {
  it('does not call it halal when the name says meat and the recorded list does not', () => {
    const r = assessHalal(P({ name: 'Spicy chicken pizza', ingredientsText: 'sugar, green tea' }));
    expect(r.level).toBe('doubtful');
    expect(r.reasons.join()).toContain('اسم المنتج');
  });
  it('trusts a vegan or vegetarian label over a meat-like name', () => {
    expect(level('soy protein, salt', 'en', { name: 'Vegan chicken', labelsTags: ['en:vegan'] })).toBe('ok');
  });
});

describe('alcohol', () => {
  it.each([
    ['it', 'farina, lievito di birra, sale'], ['fr', 'biscuit, levure de bière'], ['es', 'levadura de cerveza, sal'], ['en', 'beer yeast, salt'],
    ['fr', "moutarde: eau, vinaigre d’alcool, sel"], ['it', 'aceto di alcol, sale'], ['es', 'vinagre de alcohol'], ['en', 'spirit vinegar'],
    ['es', 'azúcar, licor de cacao'], ['en', 'cocoa liquor, sugar'], ['en', 'polyvinyl alcohol, sugar'], ['en', 'ginger beer flavour'],
  ])('is not seen where there is none, %s: %s', (lang, text) => expect(level(text, lang)).toBe('ok'));
  it.each([
    ['de', 'Zucker, Weinbrand'], ['de', 'Sahne, Rotwein'], ['de', 'Weißwein'], ['de', 'Kirschwasser, Zucker'], ['it', 'zucchero, grappa'], ['en', 'cream, sherry'],
    ['en', 'sugar, champagne'], ['en', 'flour, gin'], ['fr', 'sucre, eau-de-vie'], ['en', 'e1510'], ['fr', 'vin blanc, sel'],
  ])('is found under its other names, %s: %s', (lang, text) => expect(level(text, lang)).toBe('haram'));
  it('reads the additive number for ethanol', () => expect(level('sugar', 'en', { additivesTags: ['en:e1510'] })).toBe('haram'));
  it.each([
    ['fr', 'arôme rhum, sucre'], ['en', 'rum flavouring'], ['it', 'aroma rum'], ['de', 'alkoholfreies Bier'], ['it', 'birra analcolica'], ['fr', 'bière sans alcool'],
  ])('gives no verdict for a flavour or an "alcohol-free" drink, %s: %s', (lang, text) => expect(level(text, lang)).toBe('doubtful'));
});

describe('vinegar named after a drink', () => {
  it.each([['en', 'sherry vinegar, salt'], ['en', 'champagne vinegar'], ['fr', 'vinaigre de champagne'], ['it', 'aceto di marsala'], ['en', 'cider vinegar'], ['es', 'vinagre de jerez']])('is vinegar, %s: %s', (lang, text) => expect(level(text, lang)).toBe('ok'));
});
