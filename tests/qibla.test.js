import { describe, it, expect, vi } from 'vitest';
import { qiblaBearing, distanceToKaabaKm, headingFromEvent, turnNeeded, watchHeading } from '../src/lib/qibla.js';
import { mountQibla } from '../src/ui/qibla.js';

describe('qibla maths', () => {
  it('known bearings (approx)', () => {
    expect(qiblaBearing(51.5074, -0.1278)).toBeGreaterThan(118); // London ~119
    expect(qiblaBearing(51.5074, -0.1278)).toBeLessThan(121);
    expect(qiblaBearing(40.7128, -74.006)).toBeGreaterThan(57); // New York ~58.5
    expect(qiblaBearing(40.7128, -74.006)).toBeLessThan(60);
    expect(qiblaBearing(34.02, -6.84)).toBeGreaterThan(90); // Rabat ~97
    expect(qiblaBearing(34.02, -6.84)).toBeLessThan(103);
    expect(qiblaBearing(-33.87, 151.21)).toBeGreaterThan(275); // Sydney ~278
    expect(qiblaBearing(-33.87, 151.21)).toBeLessThan(281);
  });
  it('distance to Makkah', () => {
    expect(distanceToKaabaKm(21.4225, 39.8262)).toBe(0);
    expect(distanceToKaabaKm(51.5074, -0.1278)).toBeGreaterThan(4500);
    expect(distanceToKaabaKm(51.5074, -0.1278)).toBeLessThan(4900);
  });
  it('heading from events', () => {
    expect(headingFromEvent({ webkitCompassHeading: 90 })).toBe(90);
    expect(headingFromEvent({ absolute: true, alpha: 270 })).toBe(90);
    expect(headingFromEvent({ absolute: false, alpha: 270 })).toBeNull();
  });
  it('turn needed wraps around', () => {
    expect(turnNeeded(350, 10)).toBe(20);
    expect(turnNeeded(10, 350)).toBe(-20);
    expect(turnNeeded(100, 100)).toBe(0);
  });
  it('watchHeading listens and stops', () => {
    const t = new EventTarget(); const cb = vi.fn();
    const stop = watchHeading(cb, t);
    const ev = new Event('deviceorientationabsolute'); ev.absolute = true; ev.alpha = 180;
    t.dispatchEvent(ev);
    expect(cb).toHaveBeenCalledWith(180);
    stop(); t.dispatchEvent(ev);
    expect(cb).toHaveBeenCalledTimes(1);
  });
});

describe('qibla screen', () => {
  const loc = { lat: 34.02, lon: -6.84 };
  it('shows bearing, turns the needle and says when facing the Qibla', () => {
    const root = document.createElement('div');
    let push; const stop = vi.fn();
    const ui = mountQibla(root, { location: loc, watch: (cb) => { push = cb; return stop; }, onBack: vi.fn() });
    expect(root.querySelector('#qibla-deg').textContent).toBe(`${Math.round(ui.bearing)}°`);
    push(ui.bearing - 40);
    expect(root.querySelector('#qibla-status').textContent).toContain('لليمين');
    push(ui.bearing + 40);
    expect(root.querySelector('#qibla-status').textContent).toContain('لليسار');
    push(ui.bearing);
    expect(root.querySelector('#qibla-status').textContent).toContain('✓');
  });
  it('toggle and back stop the sensor', () => {
    const root = document.createElement('div');
    const stop = vi.fn(); const onBack = vi.fn();
    mountQibla(root, { location: loc, watch: () => stop, onBack });
    root.querySelector('[data-act=toggle]').click();
    expect(stop).toHaveBeenCalledTimes(1);
    root.querySelector('[data-act=toggle]').click();
    root.querySelector('[data-act=back]').click();
    expect(stop).toHaveBeenCalledTimes(2);
    expect(onBack).toHaveBeenCalled();
  });
  it('falls back to a plain bearing when there is no sensor', () => {
    vi.useFakeTimers();
    const root = document.createElement('div');
    mountQibla(root, { location: loc, watch: () => () => {}, onBack: vi.fn() });
    vi.advanceTimersByTime(3000);
    expect(root.querySelector('#qibla-status').textContent).toContain('لا يوجد حساس');
    vi.useRealTimers();
  });
});
