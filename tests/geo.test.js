import { describe, it, expect } from 'vitest';
import { haversineM, formatDistance, directionsUrl } from '../src/lib/geo.js';

describe('geo', () => {
  it('distance between Casablanca and Rabat is ~87 km', () => {
    const d = haversineM(33.5731, -7.5898, 34.0209, -6.8416);
    expect(d / 1000).toBeGreaterThan(80);
    expect(d / 1000).toBeLessThan(95);
  });
  it('zero distance', () => expect(haversineM(1, 1, 1, 1)).toBe(0));
  it('formats meters and km in Arabic-friendly text', () => {
    expect(formatDistance(450)).toBe('450 م');
    expect(formatDistance(1250)).toBe('1.3 كم');
    expect(formatDistance(12000)).toBe('12 كم');
  });
  it('directions url targets destination', () => {
    expect(directionsUrl(33.5, -7.6)).toBe('https://www.google.com/maps/dir/?api=1&destination=33.5,-7.6');
  });
});
