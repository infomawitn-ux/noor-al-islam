// Asks every outside service the app depends on for one small thing, so that a service that stops is
// noticed before users complain. One polite request each, once a day, under the app's own name.
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolveServices } from '../src/lib/services.js';

const UA = 'Mishkat-status-check/1.0 (+https://github.com/infomawitn-ux/noor-al-islam)';
const SITE = 'https://infomawitn-ux.github.io/noor-al-islam';

export function checks(now = new Date()) {
  const yesterday = new Date(now.getTime() - 864e5).toISOString().slice(0, 10);
  const today = `${String(now.getUTCDate()).padStart(2, '0')}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-${now.getUTCFullYear()}`;
  const s = resolveServices(JSON.parse(readFileSync(new URL('../docs/services.json', import.meta.url), 'utf8')));
  const tile = (url, z, x, y) => url.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  return [
    { name: 'Aladhan', url: `${s.aladhan}/timings/${today}?latitude=21.42&longitude=39.82` },
    { name: 'AlQuran.cloud', url: `${s.alquran}/ayah/1/ar.muyassar` },
    { name: 'QuranEnc', url: `${s.quranenc}/translation/aya/english_rwwad/1/1` },
    { name: 'Tafsir files', url: `${s.tafsir}/tafsir-al-nasafi/1/1.json` },
    { name: 'islamic.network', url: `${s.audio}/128/ar.alafasy/1.mp3` },
    { name: 'Open-Meteo', url: `${s.weather}?latitude=21.4&longitude=39.8&current=temperature_2m` },
    { name: 'Open-Meteo marine', url: `${s.marine}?latitude=21.5&longitude=39.1&current=wave_height` },
    {
      name: 'RainViewer', url: s.rain,
      // the list alone is not enough: the pictures of the rain must load too
      then: async (res) => { const j = await res.json(); return `${j.host}${j.radar.past.at(-1).path}/256/3/4/2/2/1_1.png`; },
    },
    { name: 'Nominatim', url: `${s.nominatim}/search?format=json&limit=1&q=Mecca` },
    ...s.overpass.map((o) => ({ name: `Overpass ${new URL(o).host}`, group: 'Overpass', url: `${o}?data=${encodeURIComponent('[out:json];node(1);out;')}` })),
    { name: 'Open Food Facts', url: `${s.products}/3017620422003.json?fields=code` },
    { name: 'OpenStreetMap tiles', url: tile(s.tiles, 1, 0, 0) },
    { name: 'OpenSeaMap', url: tile(s.seamarks, 10, 550, 350) },
    { name: 'NASA GIBS', url: tile(s.satellite.replace('{date}', yesterday), 3, 4, 3) },
    { name: 'APK download', url: 'https://github.com/infomawitn-ux/noor-al-islam/releases/latest/download/Noor-al-Islam.apk', method: 'HEAD' },
    { name: 'Privacy page', url: `${SITE}/privacy.html` },
    {
      name: 'YouTube live stream', url: `${SITE}/live.json`,
      then: async (res) => `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${(await res.json()).videoId}`)}`,
    },
  ];
}

async function ask(fetchImpl, url, method = 'GET') {
  const res = await fetchImpl(url, { method, headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

export async function runChecks({ fetchImpl = fetch, pause = 60_000 } = {}) {
  const results = [];
  for (const c of checks()) {
    let error = '';
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await new Promise((r) => setTimeout(r, pause)); // a passing hiccup is not an outage
      try {
        const res = await ask(fetchImpl, c.url, c.method);
        if (c.then) await ask(fetchImpl, await c.then(res));
        error = '';
        break;
      } catch (e) { error = e.message; }
    }
    results.push({ name: c.name, group: c.group, error });
  }
  const failed = results.filter((r) => r.error && !r.group).map((r) => r.name);
  // the app tries the place servers in turn, so it only matters when hardly any of them is left
  const places = results.filter((r) => r.group === 'Overpass');
  if (places.filter((r) => !r.error).length < 2) failed.push('Overpass (almost all place servers)');
  return { results, failed };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { results, failed } = await runChecks();
  const lines = results.map((r) => `${r.error ? 'DOWN' : 'ok  '} ${r.name}${r.error ? ` (${r.error})` : ''}`);
  console.log(lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${lines.join('\n')}\n\`\`\`\n`);
  for (const name of failed) console.log(`::error::${name} is not answering`);
  process.exitCode = failed.length ? 1 : 0;
}
