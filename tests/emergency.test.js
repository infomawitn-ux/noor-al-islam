import { describe, it, expect, beforeEach, vi } from 'vitest';
import { emergencyFor, countryFromLocation } from '../src/lib/emergency.js';

describe('emergency', () => {
  beforeEach(() => localStorage.clear());
  it('returns numbers for Morocco', () => {
    expect(emergencyFor('ma')).toMatchObject({ police: '190', ambulance: '150', fire: '150', fallback: false });
  });
  it('Australia is 000', () => expect(emergencyFor('AU').police).toBe('000'));
  it('unknown country falls back to 112', () => {
    const r = emergencyFor('ZZ');
    expect(r.fallback).toBe(true);
    expect(r.police).toBe('112');
  });
  it('detects country via reverse geocode and caches', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ address: { country_code: 'ma', country: 'المغرب' } }) }));
    expect(await countryFromLocation(33.5, -7.6)).toEqual({ code: 'MA', name: 'المغرب' });
    await countryFromLocation(33.51, -7.61);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it('returns null when offline and uncached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('net')));
    expect(await countryFromLocation(10, 10)).toBeNull();
  });
});
