// Markdown + charts + diagrams + verified link cards.
import { marked } from 'https://cdn.jsdelivr.net/npm/marked@12.0.2/lib/marked.esm.js';
import DOMPurify from 'https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.es.mjs';
import { esc } from './ui.js';

marked.setOptions({ gfm: true });
DOMPurify.addHook('afterSanitizeAttributes', (n) => { if (n.tagName === 'A') { n.setAttribute('target', '_blank'); n.setAttribute('rel', 'noopener noreferrer'); } });

export const md = (t = '') => DOMPurify.sanitize(marked.parse(t));
export const mdInline = (t = '') => DOMPurify.sanitize(marked.parseInline(t));
export const favicon = (domain) => `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(domain)}`;
export const PALETTE = ['#12D6D9', '#3D8EF0', '#7B5CFF', '#FF4F8B', '#FFAE1A', '#17C48C', '#0C1B2E'];

let ready = false;
function chartDefaults() {
  if (ready || !window.Chart) return;
  const C = window.Chart;
  C.defaults.font.family = 'Figtree, system-ui, sans-serif';
  C.defaults.color = '#4A5D73';
  C.defaults.borderColor = 'rgba(12,27,46,.07)';
  C.defaults.plugins.legend.labels.usePointStyle = true;
  C.defaults.plugins.legend.labels.boxWidth = 8;
  C.defaults.plugins.tooltip.backgroundColor = '#0C1B2E';
  C.defaults.plugins.tooltip.padding = 10;
  C.defaults.plugins.tooltip.cornerRadius = 8;
  ready = true;
}

const charts = new WeakMap();
export function makeChart(container, config) {
  chartDefaults();
  if (!window.Chart) { container.innerHTML = '<p class="faint">Chart is loading…</p>'; setTimeout(() => window.Chart && makeChart(container, config), 800); return; }
  charts.get(container)?.destroy();
  container.innerHTML = '';
  const canvas = document.createElement('canvas');
  container.appendChild(canvas);
  charts.set(container, new window.Chart(canvas, { ...config, options: { responsive: true, maintainAspectRatio: false, ...(config.options || {}) } }));
}

export function specToConfig(spec) {
  const type = ['bar', 'line', 'radar', 'doughnut', 'pie'].includes(spec.type) ? spec.type : 'bar';
  const round = type === 'doughnut' || type === 'pie';
  const datasets = (spec.datasets || []).slice(0, 6).map((d, i) => {
    const c = PALETTE[i % PALETTE.length];
    return {
      label: d.label || '', data: (d.data || []).map(Number),
      backgroundColor: round ? (spec.labels || []).map((_, j) => PALETTE[j % PALETTE.length]) : (type === 'radar' || type === 'line') ? c + '33' : c,
      borderColor: round ? '#fff' : c, borderWidth: round ? 3 : 2, borderRadius: type === 'bar' ? 8 : 0, fill: type === 'radar', tension: .35, pointBackgroundColor: c,
    };
  });
  const scales = type === 'radar' ? { r: { beginAtZero: true, ticks: { display: false } } } : round ? {} : { y: { beginAtZero: true }, x: { grid: { display: false } } };
  return { type, data: { labels: spec.labels || [], datasets }, options: { scales, plugins: { legend: { display: datasets.length > 1 || round, position: 'bottom' } } } };
}

let mermaidP = null;
const getMermaid = () => (mermaidP ||= import('https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.esm.min.mjs').then(m => {
  m.default.initialize({ startOnLoad: false, theme: 'base', securityLevel: 'strict', fontFamily: 'Figtree, sans-serif', themeVariables: { primaryColor: '#DBFAFA', primaryBorderColor: '#12D6D9', primaryTextColor: '#0C1B2E', lineColor: '#3D8EF0', secondaryColor: '#EDE8FF', tertiaryColor: '#F5F9FC' } });
  return m.default;
}));

let uid = 0;
export async function enhance(root) {
  for (const code of root.querySelectorAll('pre > code')) {
    const lang = (code.className.match(/language-(\w+)/) || [])[1];
    const pre = code.parentElement, src = code.textContent.trim();
    if (lang === 'chart') {
      try {
        const spec = JSON.parse(src);
        const box = document.createElement('div');
        box.className = 'viz';
        box.innerHTML = `${spec.title ? `<div class="viz-title">${esc(spec.title)}</div>` : ''}<div class="chart-box"></div>`;
        pre.replaceWith(box);
        makeChart(box.querySelector('.chart-box'), specToConfig(spec));
      } catch { /* leave as code */ }
    } else if (lang === 'mermaid') {
      const box = document.createElement('div');
      box.className = 'viz mermaid-box';
      pre.replaceWith(box);
      try { const { svg } = await (await getMermaid()).render('mmd' + (++uid), src); box.innerHTML = DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true, html: true }, ADD_TAGS: ['foreignObject'] }); }
      catch { box.remove(); }
    }
  }
}

/** Verified live links as cards. */
export function linkCards(links = []) {
  return `<div class="linkcards">${links.map(l => `
    <a class="linkcard" href="${esc(l.url)}" target="_blank" rel="noopener">
      <img src="${favicon(l.domain || '')}" alt="" loading="lazy">
      <div><b>${esc(l.title || l.domain)}</b><span>${esc(l.domain || '')}${l.date && !/^ongoing$/i.test(l.date) ? ' · ' + esc(l.date) : ''}</span>${l.note ? `<em>${esc(l.note)}</em>` : ''}</div>
    </a>`).join('')}</div>`;
}
