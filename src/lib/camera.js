// Returns startCamera or null when the device has no camera API.
export function cameraSupported() {
  return !!navigator.mediaDevices?.getUserMedia;
}

export async function startCamera(video, onCode) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  video.srcObject = stream;
  await video.play();
  let active = true;
  const stop = () => { active = false; stream.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  if ('BarcodeDetector' in window) {
    const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    (async function loop() {
      while (active) {
        try { const r = await det.detect(video); if (r[0]?.rawValue) { onCode(r[0].rawValue); return; } } catch { /* retry */ }
        await new Promise((r) => setTimeout(r, 250));
      }
    })();
  } else {
    const { BrowserMultiFormatReader } = await import('@zxing/library');
    const reader = new BrowserMultiFormatReader();
    reader.decodeFromStream(stream, video, (res) => { if (res && active) onCode(res.getText()); });
    const prev = stop;
    return () => { prev(); try { reader.reset(); } catch { /* already stopped */ } };
  }
  return stop;
}
