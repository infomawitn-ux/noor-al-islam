import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CREDITS } from '../src/lib/credits.js';
import { mountSettings } from '../src/ui/settings.js';
import { getSettings, setSetting, setAdhan } from '../src/lib/settings.js';

const read = (p) => readFileSync(p, 'utf8');

describe('services are used as their terms ask', () => {
  it('reads the satellite layer from the NASA product that still answers', () => {
    expect(read('src/lib/services.js')).toContain('VIIRS_NOAA20_CorrectedReflectance_TrueColor');
    expect(read('src/lib/services.js')).not.toContain('VIIRS_SNPP');
  });
  it('does not send positions to the mail.ru server', () => {
    expect(read('src/lib/services.js')).not.toContain('mail.ru');
  });
  it('tells map servers which app is asking', () => {
    expect(JSON.parse(read('capacitor.config.json')).appendUserAgent).toMatch(/^Mishkat\/\d.*github\.com/);
  });
  it('credits the emergency numbers source and its licence', () => {
    expect(CREDITS.find((c) => c.label === 'أرقام الطوارئ')).toMatchObject({ licence: 'CC BY-SA' });
  });
});

describe('anyone can hear the muezzin permission', () => {
  it('plays it next to his name, in the app and on the download page', () => {
    const root = document.createElement('div');
    mountSettings(root, { getSettings, setSetting, setAdhan, onChange() {}, notif: null, searchCity: async () => [], saveLocation() {}, useGps: async () => null, getLabel: () => '', version: '1.0.0' });
    const item = [...root.querySelectorAll('.credits li')].find((li) => li.textContent.includes('إيهاب'));
    expect(item.querySelector('audio').getAttribute('src')).toBe('./muezzin-permission.ogg');
    expect(readFileSync('public/muezzin-permission.ogg').length).toBeGreaterThan(1000);
    expect(read('docs/index.html')).toContain('muezzin-permission.ogg');
    expect(read('docs/index.html')).toContain('إيهاب بن رضا بن عامر عمامو');
  });
});
