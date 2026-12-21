// Qibla direction: great-circle bearing from a place to the Kaaba, and the phone's compass heading.
export const KAABA = { lat: 21.4225, lon: 39.8262 };
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
export const normalize = (a) => ((a % 360) + 360) % 360;

export function qiblaBearing(lat, lon) {
  const p1 = rad(lat); const p2 = rad(KAABA.lat); const dl = rad(KAABA.lon - lon);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return normalize(deg(Math.atan2(y, x)));
}

export function distanceToKaabaKm(lat, lon) {
  const dp = rad(KAABA.lat - lat); const dl = rad(KAABA.lon - lon);
  const a = Math.sin(dp / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(KAABA.lat)) * Math.sin(dl / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(a)));
}

// Compass heading (degrees clockwise from north) from a device-orientation event, or null.
export function headingFromEvent(e) {
  if (typeof e.webkitCompassHeading === 'number') return normalize(e.webkitCompassHeading);
  if (e.absolute && typeof e.alpha === 'number') return normalize(360 - e.alpha);
  return null;
}

// Shortest signed angle from heading to target, in -180..180 (0 = pointing at it).
export function turnNeeded(heading, target) {
  const d = normalize(target - heading);
  return d > 180 ? d - 360 : d;
}

// Starts listening to the compass; returns a stop function.
export function watchHeading(onHeading, target = window) {
  const handler = (e) => { const h = headingFromEvent(e); if (h != null) onHeading(h); };
  target.addEventListener('deviceorientationabsolute', handler, true);
  target.addEventListener('deviceorientation', handler, true);
  return () => {
    target.removeEventListener('deviceorientationabsolute', handler, true);
    target.removeEventListener('deviceorientation', handler, true);
  };
}
