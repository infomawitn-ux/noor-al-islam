import { cacheGet, cacheSet } from './cache.js';

export const REPO = 'infomawitn-ux/noor-al-islam';
// Always points at the newest release, so it never needs to change.
export const LATEST_APK = `https://github.com/${REPO}/releases/latest/download/Noor-al-Islam.apk`;

// 1 if a > b, -1 if a < b, 0 if equal (1.0.10 > 1.0.9).
export function compareVersions(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d > 0 ? 1 : -1;
  }
  return 0;
}

// Asks GitHub for the newest release. Sends nothing about the user. Returns { version, url } or null.
export async function checkUpdate(current, fetchImpl = fetch) {
  if (!current) return null;
  const key = 'latestRelease';
  let latest = cacheGet(key);
  if (!latest) {
    try {
      const res = await fetchImpl(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) return null;
      const j = await res.json();
      latest = String(j.tag_name || '').replace(/^v/, '');
      if (!/^\d+(\.\d+)*$/.test(latest)) return null;
      cacheSet(key, latest, 6 * 3600 * 1000);
    } catch { return null; }
  }
  return compareVersions(latest, current) > 0 ? { version: latest, url: LATEST_APK } : null;
}

// The "check now" button: ignores the 6-hour cache and says what happened.
// Returns { state: 'new', update } | { state: 'current' } | { state: 'error' }.
export async function checkUpdateNow(current, fetchImpl = fetch) {
  if (!current) return { state: 'error' };
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return { state: 'error' };
    const latest = String((await res.json()).tag_name || '').replace(/^v/, '');
    if (!/^\d+(\.\d+)*$/.test(latest)) return { state: 'error' };
    cacheSet('latestRelease', latest, 6 * 3600 * 1000);
    return compareVersions(latest, current) > 0 ? { state: 'new', update: { version: latest, url: LATEST_APK } } : { state: 'current' };
  } catch { return { state: 'error' }; }
}
