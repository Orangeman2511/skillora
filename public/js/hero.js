// Hero animation: a map with a dotted route that draws itself from "You are here" through
// skills to a destination career. The field changes every few seconds (tech, medicine, law, design…).
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};
function smooth(pts, closed) {
  const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${p[1][0].toFixed(1)},${p[1][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [a, b, c, e] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    d += ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)},${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)},${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`;
  }
  return d + (closed ? 'Z' : '');
}

const PERSONAS = [
  { field: 'Technology', goal: 'AI/ML Engineer', stops: ['Python', 'Statistics', 'Pandas', 'ML models'], c: '#3D8EF0' },
  { field: 'Medicine', goal: 'Doctor (MBBS)', stops: ['Biology', 'NEET prep', 'Mock tests', 'MBBS'], c: '#FF4F8B' },
  { field: 'Design', goal: 'UI/UX Designer', stops: ['Sketching', 'Figma', 'User research', 'Portfolio'], c: '#7B5CFF' },
  { field: 'Law', goal: 'Corporate Lawyer', stops: ['CLAT prep', 'Legal reasoning', 'Moot court', 'Internship'], c: '#FFAE1A' },
  { field: 'Finance', goal: 'Chartered Accountant', stops: ['Accounts', 'CA Foundation', 'Articleship', 'CA Final'], c: '#17C48C' },
  { field: 'Civil services', goal: 'IAS Officer', stops: ['NCERTs', 'Current affairs', 'Prelims', 'Mains'], c: '#12D6D9' },
  { field: 'Media', goal: 'Content Creator', stops: ['Storytelling', 'Video editing', 'First 10 videos', 'Brand deals'], c: '#FF4F8B' },
  { field: 'Business', goal: 'Product Manager', stops: ['Excel & SQL', 'User interviews', 'Case studies', 'PM internship'], c: '#3D8EF0' },
  { field: 'Aviation', goal: 'Commercial Pilot', stops: ['Physics & Maths', 'DGCA exams', 'Flying hours', 'CPL'], c: '#7B5CFF' },
  { field: 'Science', goal: 'Research Scientist', stops: ['Core subjects', 'Lab skills', 'Research paper', 'PhD'], c: '#17C48C' },
];

export function initHero() {
  const svg = document.getElementById('hero-svg');
  if (!svg || svg.dataset.ready) return;
  svg.dataset.ready = '1';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const defs = el('defs', {}, svg);
  const lg = el('linearGradient', { id: 'trail-grad', x1: '0', y1: '1', x2: '1', y2: '0' }, defs);
  el('stop', { offset: '0', 'stop-color': '#12D6D9' }, lg);
  const stopEnd = el('stop', { offset: '1', 'stop-color': '#3D8EF0' }, lg);

  const g = el('g', { class: 'contours' }, svg);
  [{ cx: 470, cy: 120, n: 9, s: 17, seed: 1.3, col: '#12D6D9' }, { cx: 165, cy: 200, n: 6, s: 16, seed: 4.1, col: '#7B5CFF' }, { cx: 360, cy: 420, n: 7, s: 18, seed: 2.6, col: '#3D8EF0' }]
    .forEach(pk => {
      for (let i = 1; i <= pk.n; i++) {
        const r = i * pk.s, pts = [];
        for (let k = 0; k < 40; k++) {
          const a = (k / 40) * Math.PI * 2;
          const w = 1 + 0.12 * Math.sin(3 * a + pk.seed + i * 0.25) + 0.07 * Math.sin(5 * a + pk.seed * 2 - i * 0.2);
          pts.push([pk.cx + Math.cos(a) * r * w * 1.15, pk.cy + Math.sin(a) * r * w * 0.85]);
        }
        el('path', { d: smooth(pts, true), stroke: pk.col, opacity: (0.55 * (1 - i / (pk.n + 2))).toFixed(2) }, g);
      }
    });

  const W = [[70, 470], [150, 380], [250, 330], [330, 250], [405, 200], [470, 120]];
  const d = smooth(W, false);
  const mask = el('mask', { id: 'trail-reveal' }, defs);
  const reveal = el('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': 14, 'stroke-linecap': 'round' }, mask);
  el('path', { d, class: 'trail-dots', mask: 'url(#trail-reveal)' }, svg);
  const len = reveal.getTotalLength();
  reveal.style.strokeDasharray = len;
  reveal.style.strokeDashoffset = len;
  const frac = W.map(([x, y]) => {
    let best = 0, bd = Infinity;
    for (let s = 0; s <= 200; s++) { const p = reveal.getPointAtLength((s / 200) * len); const dd = (p.x - x) ** 2 + (p.y - y) ** 2; if (dd < bd) { bd = dd; best = s / 200; } }
    return best;
  });

  // field badge (top-left)
  const badge = el('g', { transform: 'translate(18,22)' }, svg);
  const badgeRect = el('rect', { x: 0, y: 0, height: 32, rx: 16, fill: '#fff', stroke: '#E1E9F1' }, badge);
  const badgeDot = el('circle', { cx: 18, cy: 16, r: 6 }, badge);
  const badgeText = el('text', { x: 32, y: 21, class: 'field-tag', fill: '#0C1B2E' }, badge);

  const markers = W.map(([x, y], i) => {
    const pos = el('g', { transform: `translate(${x},${y})` }, svg);
    const m = el('g', { class: 'wp' }, pos);
    if (i === 0) {
      el('circle', { r: 9, class: 'wp-pulse' }, m);
      el('circle', { r: 9, fill: '#3D8EF0', stroke: '#fff', 'stroke-width': 3 }, m);
      const lab = el('g', { class: 'wp-label', transform: 'translate(16,8)' }, m);
      el('rect', { x: 0, y: -14, width: 104, height: 28, rx: 14 }, lab);
      el('text', { x: 14, y: 5 }, lab).textContent = 'You are here';
    } else if (i === W.length - 1) {
      el('path', { d: 'M0 0 V-46', stroke: '#0C1B2E', 'stroke-width': 3, 'stroke-linecap': 'round' }, m);
      el('path', { d: 'M0 -46 L26 -38 L0 -30 Z', class: 'flag' }, m);
      el('circle', { r: 6, class: 'wp-dot', stroke: '#0C1B2E' }, m);
      const goal = el('g', { class: 'wp-goal' }, m);
      el('rect', { x: 0, y: 0, height: 38, rx: 19 }, goal);
      el('text', { y: 25, 'text-anchor': 'middle' }, goal);
    } else {
      el('circle', { r: 7, class: 'wp-dot' }, m);
      const lab = el('g', { class: 'wp-label', transform: 'translate(14,-6)' }, m);
      el('rect', { x: 0, y: -14, height: 28, rx: 10 }, lab);
      el('text', { x: 13, y: 5 }, lab);
    }
    return m;
  });

  function setPersona(p) {
    stopEnd.setAttribute('stop-color', p.c);
    badgeText.textContent = p.field;
    badgeDot.setAttribute('fill', p.c);
    badgeRect.setAttribute('width', p.field.length * 8 + 48);
    markers.forEach((m, i) => {
      if (i === 0) return;
      if (i === markers.length - 1) {
        const w = Math.max(150, p.goal.length * 11 + 36);
        const goal = m.querySelector('.wp-goal');
        goal.setAttribute('transform', `translate(${Math.min(-w / 2, -w + 110)},-94)`);
        goal.querySelector('rect').setAttribute('width', w);
        goal.querySelector('rect').setAttribute('fill', p.c);
        const t = goal.querySelector('text'); t.textContent = p.goal; t.setAttribute('x', w / 2);
        m.querySelector('.flag').setAttribute('fill', p.c);
        return;
      }
      m.querySelector('.wp-dot').setAttribute('stroke', p.c);
      const lab = m.querySelector('.wp-label');
      lab.querySelector('text').textContent = p.stops[i - 1];
      lab.querySelector('rect').setAttribute('width', p.stops[i - 1].length * 8.2 + 26);
    });
  }

  const DUR = 2200;
  const inv = (f) => { let lo = 0, hi = 1; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; const e = m < .5 ? 2 * m * m : 1 - (-2 * m + 2) ** 2 / 2; e < f ? lo = m : hi = m; } return lo; };
  let idx = 0, timers = [];
  function play() {
    timers.forEach(clearTimeout); timers = [];
    setPersona(PERSONAS[idx++ % PERSONAS.length]);
    markers.forEach(m => m.classList.remove('on'));
    reveal.style.transition = 'none';
    reveal.style.strokeDashoffset = len;
    markers[0].classList.add('on');
    if (reduced) { reveal.style.strokeDashoffset = 0; markers.forEach(m => m.classList.add('on')); }
    else {
      requestAnimationFrame(() => requestAnimationFrame(() => { reveal.style.transition = `stroke-dashoffset ${DUR}ms cubic-bezier(.45,.05,.35,1)`; reveal.style.strokeDashoffset = 0; }));
      frac.forEach((f, i) => { if (i) timers.push(setTimeout(() => markers[i].classList.add('on'), 200 + inv(f) * DUR)); });
    }
    timers.push(setTimeout(() => {
      if (document.getElementById('landing').hidden) return;
      markers.forEach(m => m.classList.remove('on'));
      timers.push(setTimeout(play, 450));
    }, DUR + 2600));
  }
  play();
}
