/* Sun/moon button: overrides light-dark(), saved in localStorage['rk-theme'] (design.md §3). */
export function initTheme() {
  const r = document.documentElement;
  const b = document.getElementById('themeb');
  if (!b) return;
  const mq = matchMedia('(prefers-color-scheme: dark)');
  const dark = () => (r.dataset.theme ? r.dataset.theme === 'dark' : mq.matches);
  const sync = () => {
    const d = dark();
    b.setAttribute('aria-label', d ? 'Switch to light mode' : 'Switch to dark mode');
    b.title = d ? 'Light mode' : 'Dark mode';
    const m = document.querySelector('meta[name=theme-color]');
    if (m) m.content = d ? '#141312' : '#FFFFFF';
  };
  b.addEventListener('click', () => {
    const t = dark() ? 'light' : 'dark';
    r.dataset.theme = t;
    try { localStorage.setItem('rk-theme', t); } catch (e) { /* private mode */ }
    sync();
  });
  if (mq.addEventListener) mq.addEventListener('change', sync);
  sync();
}
