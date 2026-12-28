/*
 * Rankini web app: small progressive enhancements on top of server-rendered pages.
 * Everything works without JS except the live camera scanner and live hints.
 */
import './styles/app.css';
import { initTheme } from './theme.js';

initTheme();

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* Toast: dark pill, bottom centre, auto-hides (design.md §4). */
let toastT;
export function toast(msg) {
  const t = $('#toast');
  if (!t || !msg) return;
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 3200);
}
const t0 = $('#toast');
if (t0 && t0.dataset.show) setTimeout(() => toast(t0.dataset.show), 50);

/* Forms that submit on change (preview switchers, language). */
document.addEventListener('change', (e) => {
  const f = e.target.closest('form[data-autosubmit]');
  if (f && e.target.matches('select,input[type=checkbox]')) f.requestSubmit ? f.requestSubmit() : f.submit();
});

/* Sticky search: filter the .frow rows on the page. */
document.addEventListener('input', (e) => {
  if (e.target.id !== 'csearch') return;
  const q = e.target.value.toLowerCase().trim();
  let n = 0;
  $$('.frow').forEach((r) => { const hit = !q || (r.dataset.find || '').includes(q); r.hidden = !hit; if (hit) n++; });
  const nm = $('.nomatch');
  if (nm) nm.hidden = n > 0;
  $$('.favsec').forEach((h) => { h.hidden = !!q; });
});

/* Sheets: Escape closes, focus moves into the sheet. */
const sheet = $('.sheet[data-close]');
if (sheet) {
  const first = $('input:not([type=hidden]),button,a', sheet.querySelector('.sheet__in'));
  if (first && !$('[autofocus]', sheet)) try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') location.href = sheet.dataset.close; });
}

/* After a picker returns (#pk-…), put focus back on the field that opened it (design.md §10). */
if (location.hash.startsWith('#pk-')) {
  const el = document.getElementById(location.hash.slice(1));
  if (el) try { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }); } catch (e) { /* ignore */ }
}

/* Copy buttons. */
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const v = b.dataset.copy;
  try { navigator.clipboard.writeText(v).then(() => toast('Link copied: ' + v), () => toast(v)); } catch (err) { toast(v); }
});

/* Sticky offsets on phones: the top bar height (design.md §5). */
const setHdr = () => { const h = $('.top'); if (h) document.documentElement.style.setProperty('--hdr', h.offsetHeight + 'px'); };
setHdr();
window.addEventListener('resize', setHdr);

/* Live departure hint on Eats checkout. */
const busIn = $('[data-bus-time]');
if (busIn) {
  const out = $('[data-bus-hint]');
  const need = +busIn.dataset.need || 15;
  const upd = () => {
    const t = busIn.value;
    if (!/^\d\d:\d\d$/.test(t)) { out.textContent = ''; return; }
    const n = new Date(); const [h, m] = t.split(':').map(Number);
    let d = h * 60 + m - (n.getHours() * 60 + n.getMinutes());
    if (d < -60) d += 1440;
    out.style.color = '';
    if (d < 0) { out.textContent = 'That time has passed. Check the departure time.'; out.style.color = '#B3261E'; return; }
    const left = d < 60 ? d + ' min' : Math.floor(d / 60) + ' h ' + (d % 60) + ' min';
    if (d < need) { out.textContent = `Leaves in ${left}. Your order needs about ${need} min${busIn.dataset.cash ? ' (the runner collects cash first)' : ''}, so it may not be ready in time.`; out.style.color = '#B3261E'; }
    else out.textContent = `Leaves in ${left}. Your order is marked as priority for the kitchen.`;
  };
  busIn.addEventListener('input', upd); upd();
}

/* Photo inputs that preview before upload. */
document.addEventListener('change', (e) => {
  const inp = e.target.closest('input[type=file][data-preview]');
  if (!inp || !inp.files[0]) return;
  const img = document.getElementById(inp.dataset.preview);
  if (img && inp.files[0].type.startsWith('image/')) { img.src = URL.createObjectURL(inp.files[0]); img.hidden = false; const w = img.closest('[hidden]'); if (w) w.hidden = false; }
  const name = document.getElementById(inp.dataset.preview + '-name');
  if (name) name.textContent = inp.files[0].name;
});

/* QR scanner (BarcodeDetector, else jsQR from a CDN), lazy-loaded. */
if ($('[data-qr]')) import('./qr.js').then((m) => m.initQr($('[data-qr]'), toast));
