import { describe, it, expect } from 'vitest';
import { PRAYER_ORDER, PRAYER_NAMES_AR } from '../src/config.js';

describe('config', () => {
  it('has six prayer entries', () => expect(PRAYER_ORDER.length).toBe(6));
  it('names in Arabic', () => {
    expect(PRAYER_NAMES_AR.Fajr).toBe('الفجر');
    expect(PRAYER_NAMES_AR.Maghrib).toBe('المغرب');
  });
});
