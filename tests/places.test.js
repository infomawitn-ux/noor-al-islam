import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CATEGORIES, buildQuery, parsePlaces, fetchPlaces } from '../src/lib/places.js';

describe('places', () => {
  beforeEach(() => localStorage.clear());
  it('has the categories the user asked for', () => {
    const ids = CATEGORIES.map((c) => c.id);
    for (const id of ['mosque', 'hospital', 'police', 'townhall', 'hotel', 'restaurant', 'park', 'mall', 'halal-butcher', 'train', 'bus']) expect(ids).toContain(id);
  });
  it('builds an around query with radius and center', () => {
    const q = buildQuery('mosque', 33.5, -7.6, 2000);
    expect(q).toContain('around:2000,33.5,-7.6');
    expect(q).toContain('"religion"="muslim"');
    expect(q).toContain('out center');
  });
  it('unknown category throws', () => expect(() => buildQuery('nope', 1, 1, 100)).toThrow());
  it('parses nodes and ways, sorts by distance, names fallback', () => {
    const els = [
      { type: 'node', id: 1, lat: 33.51, lon: -7.6, tags: { name: 'مسجد بعيد' } },
      { type: 'way', id: 2, center: { lat: 33.5001, lon: -7.6 }, tags: { 'name:ar': 'مسجد قريب', website: 'https://x.org' } },
      { type: 'node', id: 3, lat: 33.5005, lon: -7.6, tags: {} },
    ];
    const r = parsePlaces(els, 33.5, -7.6);
    expect(r.map((p) => p.id)).toEqual(['way/2', 'node/3', 'node/1']);
    expect(r[0].name).toBe('مسجد قريب');
    expect(r[0].website).toBe('https://x.org');
    expect(r[1].name).toBe('بدون اسم');
  });
  it('fetchPlaces retries on second server and caches', async () => {
    const ok = { ok: true, json: async () => ({ elements: [{ type: 'node', id: 1, lat: 33.5, lon: -7.6, tags: { name: 'م' } }] }) };
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce(ok));
    const r = await fetchPlaces('mosque', 33.5, -7.6, 2000);
    expect(r).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    await fetchPlaces('mosque', 33.5, -7.6, 2000);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it('clear error when offline without cache', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));
    await expect(fetchPlaces('hospital', 1, 2, 2000)).rejects.toThrow('تعذر جلب الأماكن');
  });
});
