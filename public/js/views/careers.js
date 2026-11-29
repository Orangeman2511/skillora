// Careers: (1) explore ANY career with a live web overview, (2) AI-ranked careers that fit you.
import { S, save, addActivity, goal } from '../state.js';
import { esc, toast, thinking, errorBox, intro, ring, animateRings, ago } from '../ui.js';
import { makeChart, md, enhance, linkCards } from '../render.js';
import { careerInput, FIELDS } from '../careers.js';
import * as api from '../api.js';

export default {
  title: 'Careers',
  async render(root, params) {
    root.innerHTML = `
      ${intro('Explore careers', 'Search any career in the world to get a live overview: what the job is, demand, pay, how to get in, and the best courses. Below that, Skillora ranks the careers that fit you best.', 'var(--teal)')}
      <div class="panel">
        <h3>Explore any career</h3>
        <form class="toolbar" id="ex-form" style="margin-top:12px">
          <div class="field"><label for="ex-career">Career</label>${careerInput('ex-career', '')}</div>
          <button class="btn btn-grad" type="submit">Get live info</button>
        </form>
        <div class="chips" id="ex-fields" style="margin-top:12px">${Object.keys(FIELDS).map(f => `<button type="button" class="chip" data-f="${esc(f)}">${esc(f)}</button>`).join('')}</div>
        <div id="ex-field-list" class="chips" style="margin-top:10px"></div>
        <div id="ex-out" style="margin-top:16px"></div>
      </div>
      <div id="matches" class="mt"></div>`;

    // ---------- explore any career
    const out = root.querySelector('#ex-out');
    async function explore(career) {
      career = career.trim(); if (!career) return toast('Type a career first.', 'error');
      const cached = S.data.careerInfo?.[career.toLowerCase()];
      if (cached && Date.now() - cached.at < 1000 * 60 * 60 * 12) return showInfo(cached);
      out.innerHTML = '';
      const t = thinking(`Searching the web for ${career}`, ['Checking current demand…', 'Looking up pay and entry routes…', 'Finding the best courses…', 'Checking every link works…']);
      out.appendChild(t.el);
      try {
        const r = await api.careerInfo(career);
        const careerInfo = { ...(S.data.careerInfo || {}) };
        careerInfo[career.toLowerCase()] = r;
        const keys = Object.keys(careerInfo); if (keys.length > 8) delete careerInfo[keys[0]];
        save({ careerInfo });
        addActivity('explore', `Explored the career: ${career}`);
        showInfo(r);
      } catch (e) { out.innerHTML = ''; out.appendChild(errorBox(e.message, () => explore(career))); }
      finally { t.stop(); }
    }
    function showInfo(r) {
      out.innerHTML = `
        <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center;border-top:1px solid var(--line);padding-top:16px">
          <h3 style="font-size:1.5rem">${esc(r.career)}</h3>
          <span class="stamp">${r.searched ? 'Live from the web' : 'From AI knowledge'} · ${ago(r.at)}</span>
        </div>
        <div class="md mt">${md(r.text)}</div>
        ${r.sources?.length ? `<div class="livelinks"><div class="livelinks-head"><span class="dot"></span>Sources and links, checked just now</div>${linkCards(r.sources)}</div>` : ''}
        <div class="actions"><button class="btn btn-dark btn-sm" id="set-goal">Make this my goal</button><a class="btn btn-soft btn-sm" href="#/chat?q=${encodeURIComponent(`I'm interested in becoming a ${r.career}. Based on my profile, is it a good fit, and what should I do in the next 30 days?`)}">Ask the mentor about it</a><a class="btn btn-outline btn-sm" href="#/opportunities?career=${encodeURIComponent(r.career)}">Find opportunities</a></div>`;
      enhance(out.querySelector('.md'));
      out.querySelector('#set-goal').onclick = () => setGoal(r.career);
    }
    root.querySelector('#ex-form').onsubmit = (e) => { e.preventDefault(); explore(root.querySelector('#ex-career').value); };
    root.querySelector('#ex-fields').onclick = (e) => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      root.querySelectorAll('#ex-fields .chip').forEach(x => x.setAttribute('aria-pressed', x === b));
      root.querySelector('#ex-field-list').innerHTML = FIELDS[b.dataset.f].map(c => `<button type="button" class="chip" data-c="${esc(c)}">${esc(c)}</button>`).join('');
    };
    root.querySelector('#ex-field-list').onclick = (e) => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      root.querySelector('#ex-career').value = b.dataset.c;
      explore(b.dataset.c);
    };

    function setGoal(role) {
      save({ goalRole: role });
      addActivity('goal', `Set your goal: ${role}`);
      toast(`Goal set: ${role}. Your skills check, roadmap and opportunities now aim here.`, 'success');
      document.dispatchEvent(new CustomEvent('wp:goal'));
      drawMatches();
    }

    // ---------- careers that fit you
    const box = root.querySelector('#matches');
    async function generate() {
      box.innerHTML = '';
      const t = thinking('Finding careers that fit you', ['Reading your interests and skills…', 'Comparing careers across every field…', 'Ranking the best matches…']);
      box.appendChild(t.el);
      try {
        const data = await api.task('careers');
        data.paths = (data.paths || []).sort((a, b) => b.match - a.match);
        data.at = Date.now();
        save({ careers: data });
        addActivity('discover', 'Got career matches');
        drawMatches();
        document.dispatchEvent(new CustomEvent('wp:goal'));
      } catch (e) { box.innerHTML = ''; box.appendChild(errorBox(e.message, generate)); }
      finally { t.stop(); }
    }
    function drawMatches() {
      const c = S.data.careers, g = goal();
      if (!c) {
        box.innerHTML = `<div class="empty-state"><img src="/img/logo.png" alt=""><h3>Careers that fit you</h3><p>Skillora compares your interests, skills and studies with careers from every field and ranks the best matches.</p><button class="btn btn-grad" id="gen">Find my best-fit careers</button></div>`;
        box.querySelector('#gen').onclick = generate; return;
      }
      box.innerHTML = `
        <div class="grid-2">
          <div class="panel"><h3>Your best-fit careers</h3><p class="muted" style="margin-top:6px">${esc(c.summary)}</p><div class="actions"><button class="btn btn-soft btn-sm" id="regen">Match again</button><span class="stamp" style="align-self:center">Updated ${ago(c.at)}</span></div></div>
          <div class="panel"><div class="chart-box sm" id="fit"></div></div>
        </div>
        <div class="career-list mt">${c.paths.map((p, i) => {
          const have = new Set((p.haveSkills || []).map(s => s.toLowerCase())), isGoal = p.role === g;
          return `<article class="panel career ${isGoal ? 'is-goal' : ''}">
            <div class="ring">${ring(p.match)}<b>${p.match}%</b></div>
            <div>
              <h3>${esc(p.role)} ${p.field ? `<span class="tag t-violet">${esc(p.field)}</span>` : ''} ${i === 0 ? '<span class="tag t-teal">Best match</span>' : ''} ${isGoal ? '<span class="tag have">Your goal</span>' : ''}</h3>
              <p class="muted" style="margin-top:6px">${esc(p.why)}</p>
              <dl class="kv">
                <div><dt>Day to day</dt><dd>${esc(p.dayToDay)}</dd></div>
                <div><dt>Demand in India</dt><dd><b>${esc(p.demand)}</b> · ${esc(p.demandReason || '')}</dd></div>
                <div><dt>Starting pay (indicative)</dt><dd>${esc(p.salaryIndia)}</dd></div>
                <div><dt>How to get in</dt><dd>${esc(p.path || '')}</dd></div>
              </dl>
              <div class="tags mt">${(p.coreSkills || []).map(s => `<span class="tag ${have.has(s.toLowerCase()) ? 'have' : 'need'}">${have.has(s.toLowerCase()) ? '✓ ' : ''}${esc(s)}</span>`).join('')}</div>
              <p class="first-step"><b>This week:</b> ${esc(p.firstStep)}</p>
              <div class="actions">
                ${isGoal ? '<a class="btn btn-grad btn-sm" href="#/skills">Check my skills for this</a>' : `<button class="btn btn-dark btn-sm" data-goal="${esc(p.role)}">Make this my goal</button>`}
                <button class="btn btn-soft btn-sm" data-live="${esc(p.role)}">Live info</button>
              </div>
            </div>
          </article>`;
        }).join('')}</div>`;
      makeChart(box.querySelector('#fit'), {
        type: 'bar',
        data: { labels: c.paths.map(p => p.role), datasets: [{ data: c.paths.map(p => p.match), backgroundColor: ['#12D6D9', '#3D8EF0', '#7B5CFF', '#FF4F8B'], borderRadius: 8, barThickness: 22 }] },
        options: { indexAxis: 'y', scales: { x: { min: 0, max: 100 }, y: { grid: { display: false } } }, plugins: { legend: { display: false } } },
      });
      animateRings(box);
      box.querySelector('#regen').onclick = generate;
      box.querySelectorAll('[data-goal]').forEach(b => b.onclick = () => setGoal(b.dataset.goal));
      box.querySelectorAll('[data-live]').forEach(b => b.onclick = () => { root.querySelector('#ex-career').value = b.dataset.live; window.scrollTo({ top: 0, behavior: 'smooth' }); explore(b.dataset.live); });
    }

    if (params.get('auto') && !S.data.careers) generate(); else drawMatches();
  },
};
