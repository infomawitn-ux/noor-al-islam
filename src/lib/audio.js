import { service } from './services.js';
export const RECITERS = [
  { id: 'ar.alafasy', name: 'مشاري العفاسي' },
  { id: 'ar.abdurrahmaansudais', name: 'عبد الرحمن السديس', bitrate: 64 },
  { id: 'ar.husary', name: 'محمود خليل الحصري' },
  { id: 'ar.abdulsamad', name: 'عبد الباسط عبد الصمد', bitrate: 64 },
  { id: 'ar.mahermuaiqly', name: 'ماهر المعيقلي' },
  { id: 'ar.saoodshuraym', name: 'سعود الشريم', bitrate: 64 },
  { id: 'ar.hudhaify', name: 'علي الحذيفي' },
  { id: 'ar.shaatree', name: 'أبو بكر الشاطري' },
  { id: 'ar.ahmedajamy', name: 'أحمد العجمي' },
  { id: 'ar.muhammadayyoub', name: 'محمد أيوب' },
  { id: 'ar.muhammadjibreel', name: 'محمد جبريل' },
  { id: 'ar.hanirifai', name: 'هاني الرفاعي', bitrate: 64 },
  { id: 'ar.ibrahimakhbar', name: 'إبراهيم الأخضر', bitrate: 32 },
  { id: 'ar.aymanswoaid', name: 'أيمن سويد', bitrate: 64 },
];

// Not every reciter is hosted at every bitrate: a wrong one answers 403.
export const bitrateFor = (edition) => RECITERS.find((r) => r.id === edition)?.bitrate ?? 128;

export function ayahAudioUrl(edition, global, bitrate = bitrateFor(edition)) {
  return `${service('audio')}/${bitrate}/${edition}/${global}.mp3`;
}

// createPlayer(factory): factory returns an Audio-like object. Plays ayah files one by one.
export function createPlayer(factory = () => new Audio(), local = null) {
  let audio = null;
  let token = 0;
  let slowTimer = null;
  let kept = null;
  function stop() {
    token++;
    clearTimeout(slowTimer);
    if (audio) { try { audio.pause(); } catch {} }
  }
  // opts: { repeat: times each ayah is played, rate: playback speed }
  function playRange(edition, from, to, onEvent = () => {}, opts = {}) {
    stop();
    const repeat = Math.max(1, Number(opts.repeat) || 1);
    const rate = Number(opts.rate) || 1;
    let played = 0;
    const my = token;
    audio = factory();
    let cur = from;
    const next = () => {
      if (my !== token) return;
      if (cur > to) { onEvent({ type: 'done' }); return; }
      onEvent({ type: 'ayah', global: cur });
      clearTimeout(slowTimer);
      slowTimer = setTimeout(() => { if (my === token) onEvent({ type: 'slow', global: cur }); }, 10000);
      const start = (src) => {
        if (my !== token) return;
        audio.src = src;
        try { audio.defaultPlaybackRate = rate; audio.playbackRate = rate; } catch { /* unsupported */ }
        Promise.resolve(audio.play()).catch((e) => { if (my === token) onEvent({ type: 'error', reason: e?.name || 'play' }); });
      };
      const url = ayahAudioUrl(edition, cur);
      if (!local) { start(url); return; }
      // a downloaded ayah plays from the phone; anything else from the internet
      local(edition, cur).then((blob) => {
        if (my !== token) return;
        if (kept) { URL.revokeObjectURL(kept); kept = null; }
        if (blob) kept = URL.createObjectURL(blob);
        start(kept || url);
      }, () => start(url));
    };
    audio.addEventListener('playing', () => { if (my === token) { clearTimeout(slowTimer); onEvent({ type: 'playing', global: cur }); } });
    audio.addEventListener('ended', () => {
      if (my !== token) return;
      played++;
      if (played < repeat) { audio.currentTime = 0; Promise.resolve(audio.play()).catch(() => {}); return; }
      played = 0; cur++; next();
    });
    audio.addEventListener('error', () => { if (my === token) onEvent({ type: 'error', reason: 'media' + (audio.error?.code ?? '') }); });
    next();
  }
  return { playRange, stop };
}
