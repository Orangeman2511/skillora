// A searchable, grouped dropdown used for courses and careers.
// Any <input data-combo="careers|streams"> gets it automatically. Typing filters the list,
// arrow keys move, Enter picks, Esc closes, and you can always keep your own text.
import { FIELDS } from './careers.js';
import { esc } from './ui.js';

export const STREAMS = {
  'School': ['Class 9-10', 'Science (PCM)', 'Science (PCB)', 'Science (PCMB)', 'Commerce with Maths', 'Commerce without Maths', 'Arts / Humanities', 'Vocational stream'],
  'Engineering & Technology': ['B.Tech / B.E. - Computer Science', 'B.Tech - AI & Data Science', 'B.Tech - Information Technology', 'B.Tech - Electronics & Communication', 'B.Tech - Electrical', 'B.Tech - Mechanical', 'B.Tech - Civil', 'B.Tech - Chemical', 'BCA', 'B.Sc Computer Science', 'Diploma (Polytechnic)'],
  'Medical & Health': ['MBBS', 'BDS', 'B.Pharm', 'B.Sc Nursing', 'BPT (Physiotherapy)', 'BAMS / BHMS', 'B.Sc Biotechnology', 'B.Sc Microbiology'],
  'Commerce & Management': ['B.Com', 'B.Com (Hons)', 'BBA', 'BMS', 'CA / CS / CMA (pursuing)', 'B.Sc Economics'],
  'Arts, Media & Design': ['BA', 'BA (Hons) English', 'BA Psychology', 'BA Economics', 'BJMC / Mass Communication', 'B.Des', 'BFA (Fine Arts)', 'B.Arch', 'Fashion Design'],
  'Science': ['B.Sc Physics', 'B.Sc Chemistry', 'B.Sc Mathematics', 'B.Sc Statistics', 'B.Sc Agriculture'],
  'Law': ['BA LLB', 'BBA LLB', 'LLB (3-year)'],
  'Other courses': ['Hotel Management', 'Aviation', 'B.Ed', 'BSW (Social Work)', 'Sports / Physical Education'],
  'Postgraduate': ['M.Tech', 'MCA', 'MBA', 'M.Sc', 'MA', 'M.Com', 'MD / MS', 'LLM', 'M.Des', 'PhD'],
};
const SOURCES = { careers: FIELDS, streams: STREAMS };

let pop = null, input = null, items = [], active = -1;

function ensurePop() {
  if (pop) return pop;
  pop = document.createElement('div');
  pop.className = 'combo-pop';
  pop.setAttribute('role', 'listbox');
  pop.hidden = true;
  document.body.appendChild(pop);
  pop.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the input
  pop.addEventListener('click', (e) => { const o = e.target.closest('[data-v]'); if (o) choose(o.dataset.v); });
  window.addEventListener('resize', place);
  window.addEventListener('scroll', place, true);
  return pop;
}

function place() {
  if (!pop || pop.hidden || !input) return;
  const r = input.getBoundingClientRect();
  const below = window.innerHeight - r.bottom;
  pop.style.left = `${r.left}px`;
  pop.style.width = `${Math.max(r.width, 260)}px`;
  if (below < 260 && r.top > below) { pop.style.top = ''; pop.style.bottom = `${window.innerHeight - r.top + 6}px`; }
  else { pop.style.bottom = ''; pop.style.top = `${r.bottom + 6}px`; }
}

function highlight(text, q) {
  if (!q) return esc(text);
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  return i < 0 ? esc(text) : `${esc(text.slice(0, i))}<mark>${esc(text.slice(i, i + q.length))}</mark>${esc(text.slice(i + q.length))}`;
}

function render() {
  const src = SOURCES[input.dataset.combo] || {};
  const q = input.value.trim();
  const ql = q.toLowerCase();
  let html = '';
  items = [];
  for (const [group, list] of Object.entries(src)) {
    const hits = list.filter(x => !ql || x.toLowerCase().includes(ql) || group.toLowerCase().includes(ql));
    if (!hits.length) continue;
    html += `<div class="combo-group">${esc(group)}</div>`;
    for (const h of hits.slice(0, ql ? 30 : 8)) { items.push(h); html += `<div class="combo-opt" role="option" data-i="${items.length - 1}" data-v="${esc(h)}"><span>${highlight(h, q)}</span></div>`; }
  }
  const exact = items.some(x => x.toLowerCase() === ql);
  if (q && !exact) { items.unshift(q); html = `<div class="combo-opt combo-own" role="option" data-i="0" data-v="${esc(q)}"><span>Use “${esc(q)}”</span></div>` + html.replace(/data-i="(\d+)"/g, (_, n) => `data-i="${+n + 1}"`); }
  if (!items.length) html = '<div class="combo-empty">Type anything to use your own</div>';
  pop.innerHTML = html;
  active = -1;
  pop.hidden = false;
  place();
}

function move(d) {
  if (!items.length) return;
  active = (active + d + items.length) % items.length;
  pop.querySelectorAll('.combo-opt').forEach(o => o.classList.toggle('active', +o.dataset.i === active));
  pop.querySelector('.combo-opt.active')?.scrollIntoView({ block: 'nearest' });
}

function choose(v) {
  if (!input) return;
  input.value = v;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
  close();
}
function close() { if (pop) pop.hidden = true; active = -1; }

export function initCombos() {
  ensurePop();
  document.addEventListener('focusin', (e) => {
    const t = e.target.closest?.('input[data-combo]');
    if (t) { input = t; t.setAttribute('autocomplete', 'off'); render(); }
  });
  document.addEventListener('input', (e) => { if (e.target === input && e.isTrusted) render(); });
  document.addEventListener('focusout', (e) => { if (e.target === input) setTimeout(close, 120); });
  document.addEventListener('keydown', (e) => {
    if (!input || e.target !== input) return;
    if (pop.hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { render(); e.preventDefault(); return; }
    if (pop.hidden) return;
    if (e.key === 'ArrowDown') { move(1); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { move(-1); e.preventDefault(); }
    else if (e.key === 'Enter' && active >= 0) { choose(items[active]); e.preventDefault(); }
    else if (e.key === 'Escape') { close(); }
    else if (e.key === 'Tab') close();
  });
}
