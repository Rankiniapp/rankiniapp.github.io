/*
 * Rankini's public site at launch (R14). Every page works without JS. This runs the sun/moon button (shared with the
 * app, localStorage['rk-theme']) and closes the cookie notice in place.
 */
import './styles/site.css';
import { initTheme } from './theme.js';

initTheme();

const ck = document.getElementById('cookie');
if (ck) {
  ck.addEventListener('submit', (e) => {
    e.preventDefault();
    fetch(ck.action, { method: 'POST', body: new FormData(ck), redirect: 'manual' }).finally(() => ck.remove());
  });
}

/* Hero carousel: arrows, dots and turning every 7 seconds. Turning stops on hover or focus, with the pause button,
   and never starts when the person asks for reduced motion. */
const track = document.getElementById('car-track');
if (track) {
  const car = track.closest('.car');
  const nav = car.querySelector('.car__nav');
  const dots = car.querySelector('.car__dots');
  const play = car.querySelector('[data-car=play]');
  const slides = [...track.children];
  let at = 0;
  let timer = null;
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let held = false;

  const go = (i) => {
    at = (i + slides.length) % slides.length;
    track.scrollTo({ left: slides[at].offsetLeft - track.offsetLeft });
  };
  const mark = () => dots.querySelectorAll('button').forEach((d, i) => d.setAttribute('aria-current', i === at ? 'true' : 'false'));
  const tick = () => {
    clearInterval(timer);
    timer = paused || held ? null : setInterval(() => go(at + 1), 7000);
  };

  slides.forEach((s, i) => {
    s.setAttribute('aria-label', `${i + 1} of ${slides.length}: ${s.getAttribute('aria-label')}`);
    const d = document.createElement('button');
    d.type = 'button';
    d.setAttribute('aria-label', `Slide ${i + 1}: ${s.getAttribute('aria-label').replace(/^\d+ of \d+: /, '')}`);
    d.addEventListener('click', () => { go(i); tick(); });
    dots.append(d);
  });
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { at = slides.indexOf(e.target); mark(); }
  }), { root: track, threshold: 0.6 });
  slides.forEach((s) => seen.observe(s));

  car.querySelector('[data-car=prev]').addEventListener('click', () => { go(at - 1); tick(); });
  car.querySelector('[data-car=next]').addEventListener('click', () => { go(at + 1); tick(); });
  play.addEventListener('click', () => {
    paused = !paused;
    play.setAttribute('aria-pressed', paused ? 'true' : 'false');
    play.setAttribute('aria-label', paused ? 'Play the slides' : 'Pause the slides');
    tick();
  });
  if (paused) { play.setAttribute('aria-pressed', 'true'); play.setAttribute('aria-label', 'Play the slides'); }
  car.addEventListener('mouseenter', () => { held = true; tick(); });
  car.addEventListener('mouseleave', () => { held = false; tick(); });
  car.addEventListener('focusin', () => { held = true; tick(); });
  car.addEventListener('focusout', (e) => { if (!car.contains(e.relatedTarget)) { held = false; tick(); } });
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1); }
  });
  nav.hidden = false;
  mark();
  tick();
}

/* Bus companies: tapping a name opens its contact details in a modal (a <dialog>). Without JS, :target shows it. */
document.addEventListener('click', (e) => {
  const open = e.target.closest('[data-dialog]');
  if (open) {
    const d = document.getElementById(open.dataset.dialog);
    if (d && d.showModal) { e.preventDefault(); d.showModal(); }
    return;
  }
  const close = e.target.closest('[data-close]');
  if (close) {
    const d = close.closest('dialog');
    if (d && d.open) { e.preventDefault(); d.close(); }
  }
});
document.querySelectorAll('dialog.dlg').forEach((d) => {
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // a tap on the backdrop closes it
});

/* The Meals dropdown and the phone menu close on Esc, on a click elsewhere and after choosing a link. */
const menus = document.querySelectorAll('details.menu, details.mnav');
document.addEventListener('click', (e) => menus.forEach((m) => {
  if (m.open && (!m.contains(e.target) || e.target.closest('.menu__list a, .mnav__panel a'))) m.open = false;
}));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  menus.forEach((m) => { if (m.open) { m.open = false; m.querySelector('summary').focus(); } });
});

// Forms that write to us (Support, Contribute) open the visitor's email app with the message, as the site sends
// no email itself. data-subject names the form; required fields must be filled; the other fields go in the body.
document.querySelectorAll('form[data-mailto]').forEach((form) => {
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const out = form.querySelector('.result');
        const missing = [...form.querySelectorAll('[required]')].some((f) => !f.value.trim());
        if (missing) {
            out.className = 'result bad';
            out.innerHTML = '<b>Almost there</b>Fill in the fields marked as needed.';
            return;
        }
        const f = form.elements;
        const extra = [...form.querySelectorAll('input[name], select[name]:not([name=topic])')]
            .filter((i) => i.value.trim())
            .map((i) => `${form.querySelector(`label[for="${i.id}"]`)?.textContent.replace(/ \(optional\)$/, '') || i.name}: ${i.value.trim()}`);
        const body = `${f.message.value.trim()}\n\n${extra.join('\n')}`.trim();
        const subject = `${form.dataset.subject}: ${f.topic.value}`;
        window.location.href = `${form.dataset.mailto}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        out.className = 'result ok';
        out.innerHTML = '<b>Your email app is opening</b>Press send there. No email app? Write to rankiniapp@gmail.com, or message us on WhatsApp.';
    });
});

// Invite and share: the phone's share sheet where there is one, else copy the link; copy the ready message.
const shareOut = document.getElementById('share-out');
const say = (t) => { if (shareOut) shareOut.textContent = t; };
document.querySelectorAll('[data-share]').forEach((b) => {
    b.hidden = false;
    b.addEventListener('click', async () => {
        const data = { title: 'Rankini', text: b.dataset.shareText, url: b.dataset.shareUrl };
        if (navigator.share) {
            try { await navigator.share(data); } catch (e) { /* closed */ }
            return;
        }
        try { await navigator.clipboard.writeText(`${data.text} ${data.url}`); say('Copied. Paste it into your chat.'); } catch (e) { say(data.url); }
    });
});
document.querySelectorAll('[data-copy]').forEach((b) => {
    b.hidden = false;
    b.addEventListener('click', async () => {
        const text = document.getElementById(b.dataset.copy).textContent.trim();
        try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy the message'; }, 2000); } catch (e) { /* select it */ }
    });
});

// Find your bus: filter the list as the passenger types.
document.querySelectorAll('[data-busfind]').forEach((f) => {
    f.hidden = false;
    const q = f.querySelector('input');
    const items = [...document.querySelectorAll('#bus-list [data-bus]')];
    const none = document.getElementById('bus-none');
    const norm = (v) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
    q.addEventListener('input', () => {
        const v = norm(q.value);
        let shown = 0;
        items.forEach((li) => { li.hidden = v !== '' && !norm(li.dataset.bus).includes(v); if (!li.hidden) shown++; });
        none.hidden = shown > 0;
    });
});
