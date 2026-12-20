import { describe, it, expect, vi } from 'vitest';
import { RECITERS, ayahAudioUrl, createPlayer } from '../src/lib/audio.js';

describe('audio', () => {
  it('builds per-ayah url', () => {
    expect(ayahAudioUrl('ar.alafasy', 1)).toBe('https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3');
    expect(ayahAudioUrl('ar.husary', 6236, 64)).toBe('https://cdn.islamic.network/quran/audio/64/ar.husary/6236.mp3');
  });
  it('has the famous reciters', () => {
    const ids = RECITERS.map((r) => r.id);
    for (const id of ['ar.alafasy', 'ar.abdurrahmaansudais', 'ar.husary', 'ar.abdulsamad', 'ar.mahermuaiqly']) expect(ids).toContain(id);
  });
  it('plays a range sequentially and stops at end', async () => {
    const played = [];
    class FakeAudio {
      constructor() { this.listeners = {}; }
      set src(v) { this._src = v; played.push(v); queueMicrotask(() => this.listeners.ended?.()); }
      get src() { return this._src; }
      addEventListener(e, f) { this.listeners[e] = f; }
      play() { return Promise.resolve(); }
      pause() {}
    }
    const p = createPlayer(() => new FakeAudio());
    const events = [];
    await new Promise((res) => p.playRange('ar.alafasy', 2, 4, (e) => { events.push(e.type + (e.global ?? '')); if (e.type === 'done') res(); }));
    expect(played.map((u) => u.split('/').pop())).toEqual(['2.mp3', '3.mp3', '4.mp3']);
    expect(events.at(-1)).toBe('done');
  });
  it('reports error when audio fails', async () => {
    class Bad { constructor() { this.l = {}; } set src(v) { queueMicrotask(() => this.l.error?.()); } addEventListener(e, f) { this.l[e] = f; } play() { return Promise.resolve(); } pause() {} }
    const p = createPlayer(() => new Bad());
    const ev = await new Promise((res) => p.playRange('ar.alafasy', 1, 2, (e) => { if (e.type === 'error') res(e); }));
    expect(ev.type).toBe('error');
  });
});

describe('audio feedback', () => {
  it('reports playing, slow start and the failure reason', async () => {
    vi.useFakeTimers();
    const listeners = {};
    const fake = { set src(v) {}, addEventListener: (e, f) => { listeners[e] = f; }, play: () => Promise.resolve(), pause() {}, error: { code: 4 } };
    const p = createPlayer(() => fake);
    const types = [];
    p.playRange('ar.alafasy', 8, 8, (e) => types.push(e));
    vi.advanceTimersByTime(10001);
    expect(types.some((e) => e.type === 'slow')).toBe(true);
    listeners.playing();
    expect(types.some((e) => e.type === 'playing')).toBe(true);
    listeners.error();
    expect(types.at(-1)).toEqual({ type: 'error', reason: 'media4' });
    p.stop();
    vi.useRealTimers();
  });
});

describe('reciter bitrates', () => {
  it('uses the bitrate each reciter is actually hosted at', () => {
    expect(ayahAudioUrl('ar.alafasy', 8)).toContain('/128/');
    expect(ayahAudioUrl('ar.abdurrahmaansudais', 8)).toContain('/64/');
    expect(ayahAudioUrl('ar.ibrahimakhbar', 8)).toContain('/32/');
  });
  it('every reciter resolves to a url with its own bitrate', () => {
    for (const r of RECITERS) expect(ayahAudioUrl(r.id, 100)).toContain(`/${r.bitrate ?? 128}/${r.id}/100.mp3`);
  });
});
