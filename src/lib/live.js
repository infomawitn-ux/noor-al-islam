import { cacheGet, cacheSet } from './cache.js';

// The Makkah live stream. YouTube changes the video id when a stream restarts, so the id comes
// from a small file we can fix without a new APK; the built-in id is used when it is unreachable.
export const LIVE_CHANNEL = 'UCos52azQNBgW63_9uDJoPDA';
export const LIVE_DEFAULT_ID = 'IsJTAdC3-Jw';
export const LIVE_ID_URL = 'https://infomawitn-ux.github.io/noor-al-islam/live.json';
// Always resolves to whatever the channel is streaming right now (opens in the YouTube app).
export const LIVE_PAGE = `https://www.youtube.com/channel/${LIVE_CHANNEL}/live`;
const ID_RE = /^[A-Za-z0-9_-]{11}$/;

export async function liveVideoId(fetchImpl = fetch) {
  const hit = cacheGet('liveId');
  if (hit && ID_RE.test(hit)) return hit;
  try {
    const res = await fetchImpl(LIVE_ID_URL, { cache: 'no-store' });
    if (res.ok) {
      const id = (await res.json()).videoId;
      if (ID_RE.test(id)) { cacheSet('liveId', id, 3600 * 1000); return id; }
    }
  } catch { /* use the built-in id */ }
  return LIVE_DEFAULT_ID;
}

export const embedUrl = (id) => `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
