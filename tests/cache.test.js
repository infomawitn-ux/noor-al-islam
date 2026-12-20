import { describe, it, expect, beforeEach } from 'vitest';
import { cacheSet, cacheGet, cacheGetStale } from '../src/lib/cache.js';

beforeEach(() => localStorage.clear());

describe('cache', () => {
  it('returns value within ttl', () => {
    cacheSet('a', { x: 1 }, 1000);
    expect(cacheGet('a')).toEqual({ x: 1 });
  });
  it('expires but stale remains', () => {
    cacheSet('a', 5, 1000);
    const later = Date.now() + 5000;
    expect(cacheGet('a', later)).toBeNull();
    expect(cacheGetStale('a')).toBe(5);
  });
  it('missing key is null', () => {
    expect(cacheGet('nope')).toBeNull();
    expect(cacheGetStale('nope')).toBeNull();
  });
});
