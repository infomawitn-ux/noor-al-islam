import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { DEFAULTS, SERVICES_URL, resolveServices, service, refreshServices } from '../src/lib/services.js';

const give = (body) => async () => ({ ok: true, json: async () => body });

describe('service addresses can be changed without an app update', () => {
  beforeEach(() => localStorage.clear());
  it('uses the built-in address until the file says otherwise', async () => {
    expect(service('nominatim')).toBe(DEFAULTS.nominatim);
    await refreshServices(give({ nominatim: 'https://geo.example.org' }));
    expect(service('nominatim')).toBe('https://geo.example.org');
    expect(service('weather')).toBe(DEFAULTS.weather);
  });
  it('accepts only secure, complete addresses', () => {
    const r = resolveServices({
      nominatim: 'http://insecure.example', overpass: [], tiles: 'https://t.example/{z}.png',
      satellite: 'https://s.example/{z}/{x}/{y}', audio: 7, unknown: 'https://x.example',
    });
    expect(r).toEqual(DEFAULTS);
    expect(resolveServices({ overpass: ['https://a.example/api/interpreter'] }).overpass).toEqual(['https://a.example/api/interpreter']);
    expect(resolveServices(null)).toEqual(DEFAULTS);
  });
  it('keeps the last good file when the page cannot be read, and asks at most every 6 hours', async () => {
    await refreshServices(give({ weather: 'https://r.example/maps.json' }), 1e12);
    let asked = 0;
    const broken = async (url) => { asked++; expect(url).toBe(SERVICES_URL); throw new Error('offline'); };
    await refreshServices(broken, 1e12 + 3600e3);
    expect(asked).toBe(0);
    await refreshServices(broken, 1e12 + 7 * 3600e3);
    expect(asked).toBe(1);
    expect(service('weather')).toBe('https://r.example/maps.json');
  });
  it('goes back to the built-in address when the file is emptied', async () => {
    await refreshServices(give({ marine: 'https://m.example' }), 1e12);
    await refreshServices(give({}), 1e12 + 7 * 3600e3);
    expect(service('marine')).toBe(DEFAULTS.marine);
  });
  it('is the only place where those servers are written', () => {
    const hosts = /api\.aladhan|api\.alquran|cdn\.islamic|jsdelivr|raw\.githubusercontent|quranenc\.com|nominatim\.openstreetmap|overpass[.-]|api\.open-meteo|marine-api|api\.rainviewer|tile\.openstreetmap|tiles\.openseamap|gibs\.earthdata|world\.openfoodfacts/;
    for (const f of readdirSync('src', { recursive: true }).map((x) => String(x).replace(/\\/g, '/'))) {
      if (!f.endsWith('.js') || f === 'lib/services.js' || f === 'lib/credits.js' || f.startsWith('i18n/')) continue;
      expect(`${f}: ${hosts.test(readFileSync('src/' + f, 'utf8'))}`).toBe(`${f}: false`);
    }
  });
  it('has its public file, is read at startup, and the privacy policy says so', () => {
    expect(() => JSON.parse(readFileSync('docs/services.json', 'utf8'))).not.toThrow();
    expect(readFileSync('src/main.js', 'utf8')).toContain('refreshServices(');
    expect(readFileSync('docs/privacy.html', 'utf8').match(/l8:/g)).toHaveLength(2);
  });
});
