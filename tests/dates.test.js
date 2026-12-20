import { describe, it, expect } from 'vitest';
import { formatGregorian, formatHijri } from '../src/lib/dates.js';

describe('dates', () => {
  it('formats hijri', () => {
    expect(formatHijri({ day: 9, monthAr: 'رجب', year: 1448 })).toBe('9 رجب 1448 هـ');
  });
  it('formats gregorian in Arabic with latin digits', () => {
    const s = formatGregorian(new Date(2026, 11, 20));
    expect(s).toContain('2026');
    expect(s).toContain('20');
    expect(s).toContain('ديسمبر');
  });
});
