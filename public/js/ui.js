export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function esc(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function toast(msg, kind = 'info', ms = 4200) {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
}

/** Animated "AI is working" panel with rotating status lines. */
export function thinking(title, lines = []) {
  const el = document.createElement('div');
  el.className = 'thinking';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="spin"></span><p>${esc(title)}<small>${esc(lines[0] || 'Working on it…')}</small></p>`;
  let i = 0;
  const small = el.querySelector('small');
  const t = setInterval(() => {
    if (lines.length < 2) return;
    i = (i + 1) % lines.length;
    small.style.opacity = 0;
    setTimeout(() => { small.textContent = lines[i]; small.style.opacity = 1; }, 250);
  }, 2000);
  return { el, stop: () => clearInterval(t) };
}

/** Short explanation at the top of every page. */
export function intro(title, text, color = 'var(--blue)') {
  return `<div class="intro" style="--c:${color}"><h2>${esc(title)}</h2><p>${esc(text)}</p></div>`;
}

export function emptyState({ title, body, action, onAction }) {
  const el = document.createElement('div');
  el.className = 'empty-state';
  el.innerHTML = `<img src="/img/logo.png" alt=""><h3>${esc(title)}</h3><p>${esc(body)}</p>${action ? `<button class="btn btn-grad">${esc(action)}</button>` : ''}`;
  if (action) el.querySelector('button').onclick = onAction;
  return el;
}

export function errorBox(msg, retry) {
  const el = document.createElement('div');
  el.className = 'empty-state';
  el.innerHTML = `<h3>That didn't work</h3><p>${esc(msg)}</p>${retry ? '<button class="btn btn-dark">Try again</button>' : ''}`;
  if (retry) el.querySelector('button').onclick = retry;
  return el;
}

export function ago(ts) {
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return 'just now';
  if (d < 3600) return `${Math.floor(d / 60)} min ago`;
  if (d < 86400) return `${Math.floor(d / 3600)} h ago`;
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function ring(value, max = 100, color = 'url(#rg)', size = 92, stroke = 9) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const off = c * (1 - Math.max(0, Math.min(1, value / max)));
  return `<svg viewBox="0 0 ${size} ${size}"><defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stop-color="#12D6D9"/><stop offset="1" stop-color="#3D8EF0"/></linearGradient></defs><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#EAF2F8" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${c}" data-off="${off}" stroke-linecap="round" style="transition: stroke-dashoffset 1.1s cubic-bezier(.22,.9,.3,1)"/></svg>`;
}
export function animateRings(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => root.querySelectorAll('circle[data-off]').forEach(c => { c.style.strokeDashoffset = c.dataset.off; })));
}
