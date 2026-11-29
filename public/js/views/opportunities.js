// Opportunities: live competitions, hackathons, courses, internships, jobs, scholarships and events
// (searched on the web now, every link checked), plus practical project ideas.
import { S, save, addActivity, goal } from '../state.js';
import { esc, toast, thinking, errorBox, intro, ago } from '../ui.js';
import { favicon } from '../render.js';
import { boards, boardCards, google } from '../links.js';
import { careerInput } from '../careers.js';
import * as api from '../api.js';

const KINDS = [['competitions', 'Competitions'], ['hackathons', 'Hackathons'], ['courses', 'Courses'], ['internships', 'Internships'], ['jobs', 'Jobs'], ['scholarships', 'Scholarships'], ['events', 'Events & workshops']];

export default {
  title: 'Opportunities',
  async render(root, params) {
    let tab = params.get('tab') || 'live';
    let career = params.get('career') || goal() || '';
    let kind = 'competitions';
    const loc = S.data.profile.location || 'India';

    function shell() {
      root.innerHTML = `
        ${intro('Opportunities and projects', 'Pick a type and Skillora searches the web right now for open competitions, hackathons, courses, internships, jobs and scholarships for your career. Every link is opened and checked before it is shown. The Projects tab suggests hands-on work to build your portfolio.', 'var(--amber)')}
        <div class="tabs" role="tablist"><button role="tab" aria-selected="${tab === 'live'}" data-tab="live">Live opportunities</button><button role="tab" aria-selected="${tab === 'projects'}" data-tab="projects">Project ideas</button></div>
        <div class="panel"><div class="toolbar"><div class="field"><label for="o-career">Career</label>${careerInput('o-career', career)}</div></div><div id="tab-body" class="mt"></div></div>
        <div id="out" class="mt"></div>`;
      root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; career = root.querySelector('#o-career').value.trim() || career; shell(); });
      root.querySelector('#o-career').onchange = (e) => { career = e.target.value.trim(); if (tab === 'live') showBoards(); };
      tab === 'live' ? live() : projects();
    }
    const readCareer = () => { career = root.querySelector('#o-career').value.trim(); if (!career) toast('Type or pick a career first.', 'error'); return career; };

    // ---------------- live
    function live() {
      root.querySelector('#tab-body').innerHTML = `
        <div class="chips" id="kinds">${KINDS.map(([k, l]) => `<button class="chip" aria-pressed="${k === kind}" data-k="${k}">${l}</button>`).join('')}</div>
        <div class="actions"><button class="btn btn-grad" id="go">Search live now</button></div>`;
      root.querySelector('#kinds').onclick = (e) => {
        const b = e.target.closest('[data-k]'); if (!b) return;
        kind = b.dataset.k;
        root.querySelectorAll('#kinds .chip').forEach(x => x.setAttribute('aria-pressed', x === b));
        const c = S.data.oppCache?.[kind + '|' + career]; c ? showResult(c) : showBoards();
      };
      root.querySelector('#go').onclick = () => readCareer() && search();
      const c = S.data.oppCache?.[kind + '|' + career]; c ? showResult(c) : showBoards();
    }

    async function search() {
      const out = root.querySelector('#out');
      out.innerHTML = '';
      const label = KINDS.find(k => k[0] === kind)[1].toLowerCase();
      const t = thinking(`Searching the web for ${label}`, ['Running live Google searches…', 'Skipping anything already closed…', 'Opening every link to check it works…']);
      out.appendChild(t.el);
      try {
        const r = await api.opportunities(kind, career);
        const cache = { ...(S.data.oppCache || {}) };
        cache[kind + '|' + career] = r;
        const keys = Object.keys(cache); if (keys.length > 10) delete cache[keys[0]];
        save({ oppCache: cache });
        addActivity('opportunities', `Searched live ${label} for ${career}`);
        showResult(r);
      } catch (e) { out.innerHTML = ''; out.appendChild(errorBox(e.message, search)); }
      finally { t.stop(); }
    }

    function showResult(r) {
      const items = r.items?.length ? r.items : (r.sources || []);
      const label = KINDS.find(k => k[0] === r.kind)?.[1] || '';
      root.querySelector('#out').innerHTML = `
        <div class="panel">
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h3>${esc(label)} for ${esc(r.career)}</h3><span class="stamp">${r.searched ? 'Live web search' : 'AI suggestions'} · ${items.length} working links · ${ago(r.at)}</span></div>
          ${items.length ? `<div class="opp-cards">${items.map(i => `
            <a class="opp" href="${esc(i.url)}" target="_blank" rel="noopener">
              <div class="opp-top"><img src="${favicon(i.domain)}" alt=""><span>${esc(i.org || i.domain)}</span></div>
              <b>${esc(i.title)}</b>
              ${i.date ? `<span class="when">${esc(i.date)}</span>` : ''}
              ${i.note ? `<p>${esc(i.note)}</p>` : ''}
            </a>`).join('')}</div>`
            : `<p class="muted mt">No open ${esc(label.toLowerCase())} with working links were found right now. Try another type, or use the shortcuts below.</p>`}
          <p class="faint mt">Dates change often, so confirm the deadline on the official page before applying. <a href="${google(`${r.career} ${label} ${new Date().getFullYear()}`)}" target="_blank" rel="noopener">Search Google for more ↗</a></p>
        </div>
        <div class="panel mt"><h3>Quick links</h3><p class="faint">Trusted sites, pre-filled for ${esc(r.career)}.</p><div class="boards">${boardCards(boards(r.career, loc, r.kind).concat(boards(r.career, loc, 'all').filter(b => b.k !== r.kind)).slice(0, 8))}</div></div>`;
    }

    function showBoards() {
      root.querySelector('#out').innerHTML = `<div class="panel"><h3>Quick links</h3><p class="faint">Trusted sites${career ? `, pre-filled for ${esc(career)}` : ''}. Press “Search live now” to find specific open opportunities.</p><div class="boards">${boardCards(boards(career || 'student', loc, kind).concat(boards(career || 'student', loc, 'all').filter(b => b.k !== kind)).slice(0, 8))}</div></div>`;
    }

    // ---------------- projects
    function projects() {
      const pr = S.data.projects;
      root.querySelector('#tab-body').innerHTML = `<div class="actions" style="margin-top:0"><button class="btn btn-grad" id="pgen">${pr ? 'Suggest different projects' : 'Suggest projects for me'}</button></div>`;
      root.querySelector('#pgen').onclick = () => readCareer() && genProjects(!!pr && pr.role === career);
      drawProjects();
    }
    async function genProjects(more) {
      const out = root.querySelector('#out');
      out.innerHTML = '';
      const t = thinking(`Finding projects for a future ${career}`, ['Matching your level…', 'Looking for real problems to solve…']);
      out.appendChild(t.el);
      try {
        const d = await api.task('projects', { role: career, avoid: more ? (S.data.projects?.list || []).map(p => p.title) : [] });
        save({ projects: { role: career, list: d.projects || [], at: Date.now() } });
        addActivity('projects', `Got project ideas for ${career}`);
        drawProjects();
      } catch (e) { out.innerHTML = ''; out.appendChild(errorBox(e.message, () => genProjects(more))); }
      finally { t.stop(); }
    }
    function drawProjects() {
      const pr = S.data.projects, st = S.data.projectStatus || {};
      const out = root.querySelector('#out');
      if (!pr) { out.innerHTML = `<div class="empty-state"><img src="/img/logo.png" alt=""><h3>Learn by doing</h3><p>Get six projects matched to your career and level, from a weekend task to a portfolio centrepiece.</p></div>`; return; }
      out.innerHTML = `<p class="faint" style="margin-bottom:10px">Projects for ${esc(pr.role)}</p><div class="grid-3">${pr.list.map((p, i) => `
        <article class="panel proj">
          <div style="display:flex;justify-content:space-between;align-items:center"><span class="tag lvl-${esc(p.level)}">${esc(p.level)}</span><span class="faint">~${p.hours} hrs</span></div>
          <h3>${esc(p.title)}</h3><p class="muted" style="margin-top:4px">${esc(p.pitch)}</p>
          <div class="tags mt">${p.skills.map(s => `<span class="tag">${esc(s)}</span>`).join('')}</div>
          <ul>${(p.steps || []).map(s => `<li>${esc(s)}</li>`).join('')}</ul>
          <p class="first-step"><b>Show it off:</b> ${esc(p.showcase)}</p>
          <div class="actions">
            <button class="btn btn-sm ${st[p.title] === 'done' ? 'btn-soft' : 'btn-dark'}" data-i="${i}">${st[p.title] === 'done' ? 'Completed ✓' : st[p.title] === 'doing' ? 'Mark completed' : "I'm doing this"}</button>
            <a class="btn btn-outline btn-sm" href="${google(p.query + ' examples')}" target="_blank" rel="noopener">See examples</a>
          </div>
        </article>`).join('')}</div>`;
      out.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        const p = pr.list[+b.dataset.i], cur = st[p.title];
        if (cur === 'done') return;
        const next = cur === 'doing' ? 'done' : 'doing';
        save({ projectStatus: { ...st, [p.title]: next } });
        addActivity('project', next === 'done' ? `Completed project: ${p.title}` : `Started project: ${p.title}`);
        drawProjects();
      });
    }

    shell();
  },
};
