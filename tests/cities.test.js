// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { searchCities, nearestCity, loadCities, forgetCities } from '../src/lib/cities.js';
import { searchCity, placeName } from '../src/lib/location.js';
import { countryFromLocation } from '../src/lib/emergency.js';

const list = JSON.parse(readFileSync('public/data/cities.json', 'utf8'));
const noNet = () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
  vi.stubGlobal('navigator', { language: 'en' });
  vi.stubGlobal('fetch', vi.fn(async (u) => { if (u === './data/cities.json') return { ok: true, json: async () => list }; throw new Error('net'); }));
  forgetCities();
};

describe('cities without internet', () => {
  it('finds a city by its name, ignoring case and accents, or in Arabic', () => {
    vi.stubGlobal('navigator', { language: 'en' }); vi.stubGlobal('localStorage', { getItem: () => null });
    expect(searchCities(list, 'trento')[0].label).toContain('Trento');
    expect(searchCities(list, 'MECCA')[0].lat).toBeCloseTo(21.4, 0);
    expect(searchCities(list, 'Roma')[0].label).toContain('Rome');
    expect(searchCities(list, 'milano')[0].label).toContain('Milan');
    const tunis = searchCities(list, 'تونس')[0];
    expect(tunis.lat).toBeCloseTo(36.8, 0);
    expect(searchCities(list, 'الدار البيضاء').some((c) => c.label.includes('Morocco'))).toBe(true);
    expect(searchCities(list, 'مكة')[0].lat).toBeCloseTo(21.4, 0);
    expect(searchCities(list, 'x')).toEqual([]);
  });
  it('knows the nearest town, and none in mid ocean', () => {
    expect(nearestCity(list, 46.14, 11.11)[0]).toBe('Trento');
    expect(nearestCity(list, -40, -130)).toBeNull();
  });
  it('answers the city search, the place name and the country when the internet is gone', async () => {
    noNet();
    expect((await searchCity('casablanca'))[0].label).toContain('Morocco');
    expect(await placeName(46.14, 11.11)).toContain('Trento');
    expect((await countryFromLocation(46.14, 11.11)).code).toBe('IT');
    expect((await loadCities()).length).toBeGreaterThan(30000);
    vi.unstubAllGlobals(); forgetCities();
  });
});
