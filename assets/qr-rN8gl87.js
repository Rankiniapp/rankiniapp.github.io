/*
 * Live camera QR scanner (design.md §7 Code scanner), ported from the prototype.
 * Opens the back camera; reads Rankini codes or links like rankini.co.za/c/STALL-14.
 */
let det = null;
async function getDet() {
  if (det) return det;
  if ('BarcodeDetector' in window) {
    try {
      const f = await window.BarcodeDetector.getSupportedFormats();
      if (f.includes('qr_code')) {
        const d = new window.BarcodeDetector({ formats: ['qr_code'] });
        return (det = async (src) => { const r = await d.detect(src); return r[0] && r[0].rawValue; });
      }
    } catch (e) { /* fall through */ }
  }
  await new Promise((ok, no) => {
    if (window.jsQR) return ok();
    const sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
    sc.onload = ok; sc.onerror = no;
    document.head.appendChild(sc);
  });
  const cv = document.createElement('canvas');
  const cx = cv.getContext('2d', { willReadFrequently: true });
  return (det = async (src) => {
    const w = src.videoWidth || src.naturalWidth || src.width;
    const h = src.videoHeight || src.naturalHeight || src.height;
    if (!w || !h) return null;
    const k = Math.min(1, 800 / Math.max(w, h));
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    cx.drawImage(src, 0, 0, cv.width, cv.height);
    const r = window.jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
    return r && r.data;
  });
}

export function initQr(root, toast) {
  const video = root.querySelector('[data-qr-video]');
  const msg = root.querySelector('[data-qr-msg]');
  const err = root.querySelector('[data-qr-err]');
  const photo = root.querySelector('[data-qr-photo]');
  const openUrl = root.dataset.open;
  let stream = null; let loop = 0;

  const stop = () => { if (loop) cancelAnimationFrame(loop); loop = 0; if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } };
  const found = (raw) => {
    stop();
    const key = (String(raw).trim().split(/[/?#=&]/).filter(Boolean).pop() || '').toUpperCase().replace(/\s+/g, '');
    try { navigator.vibrate && navigator.vibrate(60); } catch (e) { /* ignore */ }
    location.href = openUrl.replace('CODE', encodeURIComponent(key));
  };
  const fail = (denied) => {
    if (video) video.closest('.qrbox').hidden = true;
    if (msg) msg.hidden = true;
    err.hidden = false;
    err.textContent = denied ? 'Camera access is blocked. Allow it in your browser settings, or take a photo of the code instead.' : "The live camera isn't available here. Take a photo of the code instead.";
    photo.closest('label').classList.replace('g', 'p');
  };

  (async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw { name: 'NoCamera' };
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      video.srcObject = stream; await video.play().catch(() => {});
      msg.textContent = 'Point your camera at a Rankini QR code';
      let last = 0; let busy = false;
      const tick = async (t) => {
        if (!stream) return;
        loop = requestAnimationFrame(tick);
        if (busy || t - last < 250 || video.readyState < 2) return;
        last = t; busy = true;
        try { const d = await getDet(); const v = await d(video); if (v && stream) found(v); } catch (e) { /* keep scanning */ }
        busy = false;
      };
      loop = requestAnimationFrame(tick);
    } catch (e) { fail(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')); }
  })();

  photo.addEventListener('change', () => {
    const f = photo.files && photo.files[0]; if (!f) return;
    const im = new Image(); const u = URL.createObjectURL(f);
    im.onload = async () => {
      try { const d = await getDet(); const v = await d(im); URL.revokeObjectURL(u); if (v) found(v); else toast("We couldn't find a QR code in that photo. Get closer and try again."); }
      catch (e) { toast("We couldn't read that photo. Try again, or type the code."); }
    };
    im.onerror = () => toast("That photo couldn't be opened.");
    im.src = u;
  });
  window.addEventListener('pagehide', stop);
}
