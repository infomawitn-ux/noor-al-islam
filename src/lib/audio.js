export const RECITERS = [
  { id: 'ar.alafasy', name: 'مشاري العفاسي' },
  { id: 'ar.abdurrahmaansudais', name: 'عبد الرحمن السديس' },
  { id: 'ar.husary', name: 'محمود خليل الحصري' },
  { id: 'ar.abdulsamad', name: 'عبد الباسط عبد الصمد' },
  { id: 'ar.mahermuaiqly', name: 'ماهر المعيقلي' },
  { id: 'ar.saoodshuraym', name: 'سعود الشريم' },
  { id: 'ar.hudhaify', name: 'علي الحذيفي' },
  { id: 'ar.shaatree', name: 'أبو بكر الشاطري' },
  { id: 'ar.ahmedajamy', name: 'أحمد العجمي' },
  { id: 'ar.muhammadayyoub', name: 'محمد أيوب' },
  { id: 'ar.muhammadjibreel', name: 'محمد جبريل' },
  { id: 'ar.hanirifai', name: 'هاني الرفاعي' },
  { id: 'ar.ibrahimakhbar', name: 'إبراهيم الأخضر' },
  { id: 'ar.aymanswoaid', name: 'أيمن سويد' },
];

export function ayahAudioUrl(edition, global, bitrate = 128) {
  return `https://cdn.islamic.network/quran/audio/${bitrate}/${edition}/${global}.mp3`;
}

// createPlayer(factory): factory returns an Audio-like object. Plays ayah files one by one.
export function createPlayer(factory = () => new Audio()) {
  let audio = null;
  let token = 0;
  function stop() {
    token++;
    if (audio) { try { audio.pause(); } catch {} }
  }
  function playRange(edition, from, to, onEvent = () => {}) {
    stop();
    const my = token;
    audio = factory();
    let cur = from;
    const next = () => {
      if (my !== token) return;
      if (cur > to) { onEvent({ type: 'done' }); return; }
      onEvent({ type: 'ayah', global: cur });
      audio.src = ayahAudioUrl(edition, cur);
      Promise.resolve(audio.play()).catch(() => { if (my === token) onEvent({ type: 'error' }); });
    };
    audio.addEventListener('ended', () => { cur++; next(); });
    audio.addEventListener('error', () => { if (my === token) onEvent({ type: 'error' }); });
    next();
  }
  return { playRange, stop };
}
