import { describe, it, expect } from 'vitest';
import { assessHealth } from '../src/lib/health.js';

describe('health', () => {
  it('nutella-like: cons for sugar, fat, sat fat, nova4; advice present', () => {
    const r = assessHealth({ nutrientLevels: { sugars: 'high', fat: 'high', 'saturated-fat': 'high', salt: 'low' }, nova: 4, nutriscore: 'e', nutriments: { fiber_100g: 0, proteins_100g: 6.3 }, allergens: ['en:milk', 'en:nuts'] });
    expect(r.cons.join(' ')).toContain('السكر');
    expect(r.cons.join(' ')).toContain('مصنّع');
    expect(r.pros.join(' ')).toContain('الملح');
    expect(r.allergens).toEqual(['الحليب', 'المكسرات']);
    expect(r.advice.length).toBeGreaterThan(0);
  });
  it('healthy: nutriscore a gives a pro and advice is positive', () => {
    const r = assessHealth({ nutrientLevels: { sugars: 'low', fat: 'low' }, nova: 1, nutriscore: 'a', nutriments: { fiber_100g: 6, proteins_100g: 12 }, allergens: [] });
    expect(r.cons).toHaveLength(0);
    expect(r.pros.join(' ')).toContain('الألياف');
  });
  it('missing data yields empty lists, not a crash', () => {
    const r = assessHealth({});
    expect(r.pros).toEqual([]); expect(r.cons).toEqual([]);
    expect(r.advice[0]).toContain('لا تتوفر');
  });
});
