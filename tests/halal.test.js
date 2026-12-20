import { describe, it, expect } from 'vitest';
import { assessHalal } from '../src/lib/halal.js';

const P = (o) => ({ ingredientsTags: [], additivesTags: [], labelsTags: [], ingredientsText: '', ...o });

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
    expect(assessHalal(P({ additivesTags: ['en:e120'] })).level).toBe('doubtful');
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
