// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { checks, runChecks } from '../scripts/check-services.mjs';

const reply = (status, body = 'x') => ({ ok: status < 400, status, text: async () => body, json: async () => JSON.parse(body) });
const bodies = (url) => {
  if (url.includes('weather-maps')) return '{"host":"https://h","radar":{"past":[{"path":"/p"}]}}';
  if (url.endsWith('live.json')) return '{"videoId":"abc"}';
  return '{}';
};
const healthy = async (url) => reply(200, bodies(url));

describe('daily service check', () => {
  it('covers every outside server the app asks for data', () => {
    const names = checks().map((c) => c.name).join(' ');
    for (const n of ['Aladhan', 'AlQuran', 'islamic.network', 'Open-Meteo', 'RainViewer', 'Nominatim', 'Overpass', 'Open Food Facts', 'OpenStreetMap', 'OpenSeaMap', 'NASA', 'APK', 'YouTube']) expect(names).toContain(n);
  });
  it('passes when everything answers', async () => {
    expect((await runChecks({ fetchImpl: healthy, pause: 0 })).failed).toEqual([]);
  });
  it('names the service that stopped, after trying twice', async () => {
    let tries = 0;
    const r = await runChecks({ pause: 0, fetchImpl: async (url) => (url.includes('openfoodfacts') ? (tries++, reply(503)) : healthy(url)) });
    expect(r.failed).toEqual(['Open Food Facts']);
    expect(tries).toBe(2);
  });
  it('tolerates one place server being down, but not all but one', async () => {
    const down = (hosts) => async (url) => (hosts.some((h) => url.includes(h)) ? reply(504) : healthy(url));
    expect((await runChecks({ pause: 0, fetchImpl: down(['private.coffee']) })).failed).toEqual([]);
    const r = await runChecks({ pause: 0, fetchImpl: down(['private.coffee', 'kumi', 'overpass-api.de']) });
    expect(r.failed.join()).toContain('Overpass');
  });
  it('checks the same place servers the app uses', () => {
    const app = readFileSync('src/lib/places.js', 'utf8').match(/https:\/\/[^']+\/api\/interpreter/g);
    const mine = checks().filter((c) => c.group === 'Overpass').map((c) => c.url.split('?')[0]);
    expect(mine).toEqual(app);
  });
  it('runs every day on GitHub', () => {
    const yml = readFileSync('.github/workflows/check-services.yml', 'utf8');
    expect(yml).toMatch(/cron: '\d+ \d+ \* \* \*'/);
    expect(yml).toContain('node scripts/check-services.mjs');
  });
});
