// Roadmap: week-by-week plan with tick-off tasks, resources, milestones and "update my plan".
import { S, save, addActivity, goal, roadmapPct } from '../state.js';
import { esc, toast, thinking, errorBox, intro, ago } from '../ui.js';
import { resourceUrl } from '../links.js';
import { PALETTE } from '../render.js';
import { careerInput } from '../careers.js';
import { PLAN_LENGTHS } from '../onboarding.js';
import * as api from '../api.js';

export default {
  title: 'Roadmap',
  async render(root, params) {
    const p = S.data.profile;
    let role = S.data.roadmap?.role || goal() || '';
    let hours = S.data.roadmap?.hours || p.hours || 10;
    let weeks = Math.min(52, S.data.roadmap?.weeks || p.weeks || 12);

    const head = intro('Your week-by-week roadmap', 'A plan sized to the hours you have, starting from what you already know. Tick tasks as you finish them; when you have made progress, press “Update my plan” and Skillora re-plans around it.', 'var(--pink)');

    function setup(isNew) {
      return `<div class="panel" id="setup">
        <div class="toolbar">
          <div class="field"><label for="r-role">Career</label>${careerInput('r-role', role)}</div>
          <div class="field" style="min-width:120px;flex:.4"><label for="r-hours">Hours / week</label><input class="input" type="number" min="2" max="40" id="r-hours" value="${hours}"></div>
          <div class="field" style="min-width:140px;flex:.4"><label for="r-weeks">Length</label><select class="select" id="r-weeks">${PLAN_LENGTHS.map(([w, l]) => `<option value="${w}" ${w === weeks ? 'selected' : ''}>${l} (${w} weeks)</option>`).join('')}</select></div>
          <button class="btn ${isNew ? 'btn-grad' : 'btn-dark'}" id="gen">${isNew ? 'Create my roadmap' : 'Create a new roadmap'}</button>
        </div>
        ${S.data.gap ? `<p class="faint" style="margin-top:10px">Your gap analysis for ${esc(S.data.gap.role)} will be used to focus the plan.</p>` : '<p class="faint" style="margin-top:10px">Tip: do a <a href="#/skills">skills check</a> first so the plan targets your weakest skills.</p>'}
      </div>`;
    }
    function bindSetup() {
      root.querySelector('#gen').onclick = () => {
        role = root.querySelector('#r-role').value.trim();
        if (!role) return toast('Type or pick a career first.', 'error');
        hours = Math.max(2, Math.min(40, +root.querySelector('#r-hours').value || 10));
        weeks = +root.querySelector('#r-weeks').value;
        const done = (S.data.roadmap?.phases || []).flatMap(x => x.tasks).filter(t => t.done).length;
        if (done && !confirm('Start a new roadmap? Your finished tasks stay in your progress.')) return;
        generate(false);
      };
    }

    async function generate(adapt) {
      root.innerHTML = head;
      const t = thinking(adapt ? 'Updating your plan around your progress' : `Planning ${weeks} weeks towards ${role}`, ['Starting from what you know…', 'Fitting tasks to your hours…', 'Picking free resources…', 'Adding milestones…']);
      root.appendChild(t.el);
      try {
        const gaps = S.data.gap?.role === role ? [...S.data.gap.gaps].sort((a, b) => (b.required - b.current) - (a.required - a.current)).map(g => g.skill) : [];
        const data = await api.task('roadmap', { role, hours, weeks, gaps, completed: (S.data.completedLog || []).map(x => x.title), adapt });
        data.phases = (data.phases || []).map((ph, i) => ({ ...ph, tasks: (ph.tasks || []).map((tk, j) => ({ ...tk, id: `${Date.now().toString(36)}-${i}-${j}`, done: false })) }));
        Object.assign(data, { role, hours, weeks, at: Date.now(), version: (S.data.roadmap?.version || 0) + 1 });
        save({ roadmap: data, goalRole: S.data.goalRole || role });
        addActivity('roadmap', adapt ? 'Updated your roadmap' : `Created a ${weeks}-week roadmap for ${role}`);
        document.dispatchEvent(new CustomEvent('wp:nav'));
        draw();
        toast(adapt ? 'Plan updated around your progress.' : 'Your roadmap is ready.', 'success');
      } catch (e) { root.innerHTML = head; root.appendChild(errorBox(e.message, () => generate(adapt))); }
      finally { t.stop(); }
    }

    function draw() {
      const r = S.data.roadmap;
      if (!r) { root.innerHTML = head + setup(true); bindSetup(); return; }
      const all = r.phases.flatMap(x => x.tasks), done = all.filter(t => t.done).length, pct = roadmapPct();
      const cur = r.phases.findIndex(ph => ph.tasks.some(t => !t.done));
      root.innerHTML = head + `
        <div class="panel">
          <div class="rm-head">
            <div style="max-width:62ch"><h2 style="font-size:clamp(1.4rem,2.4vw,1.9rem);font-weight:800">${esc(r.title)}</h2><p class="muted" style="margin-top:6px">${esc(r.summary)}</p><p class="stamp" style="margin-top:6px">${r.hours} hrs/week · ${r.weeks} weeks · made ${ago(r.at)}</p></div>
            <div style="min-width:250px"><div style="display:flex;justify-content:space-between"><b>${Math.round(pct)}% done</b><span class="faint">${done}/${all.length} tasks</span></div><div class="rm-bar"><i style="width:${pct}%"></i></div>
              <div class="actions"><button class="btn btn-grad btn-sm" id="adapt">Update my plan</button><button class="btn btn-outline btn-sm" id="new">New roadmap</button></div></div>
          </div>
          <div id="setup-slot" hidden class="mt"></div>
          <div class="trail">${r.phases.map((ph, i) => {
            const complete = ph.tasks.every(t => t.done);
            return `<section class="phase ${complete ? 'complete' : i === cur ? 'current' : ''}" style="--pc:${PALETTE[i % 5]}">
              <div class="phase-head"><span class="wk">Weeks ${esc(ph.weeks)}</span><h3>${esc(ph.focus)}</h3></div>
              <p class="goal">${esc(ph.goal)}</p>
              <ul class="tasks">${ph.tasks.map(t => `<li class="task ${t.done ? 'done' : ''}">
                <input type="checkbox" class="check" data-id="${t.id}" ${t.done ? 'checked' : ''} aria-label="Mark done: ${esc(t.title)}">
                <div><div class="t-title">${esc(t.title)}</div><div class="t-meta"><span class="t-type ${esc(t.type)}">${esc(t.type)}</span><span>${t.hours} hrs</span><a href="${resourceUrl(t)}" target="_blank" rel="noopener">${esc(t.resource)} ↗</a></div></div>
                <a class="icon-btn" title="Ask the mentor" aria-label="Ask the mentor about this task" href="#/chat?q=${encodeURIComponent(`Help me with this task: "${t.title}" (resource: ${t.resource}). How should I approach it step by step?`)}"><svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg></a></li>`).join('')}</ul>
              <div class="milestone">🏁 <span><b>Milestone:</b> ${esc(ph.milestone)}</span></div>
            </section>`;
          }).join('')}</div>
        </div>`;
      root.querySelectorAll('.check').forEach(cb => cb.onchange = () => toggle(cb.dataset.id, cb.checked));
      root.querySelector('#adapt').onclick = () => (done || Object.keys(S.data.skillScores || {}).length) ? generate(true) : toast('Finish a few tasks or take a skills check first, then update.');
      root.querySelector('#new').onclick = () => { const s = root.querySelector('#setup-slot'); s.hidden = !s.hidden; if (!s.hidden) { s.innerHTML = setup(false); bindSetup(); } };
    }

    function toggle(id, checked) {
      const r = S.data.roadmap;
      let task, phase;
      r.phases.forEach(ph => ph.tasks.forEach(t => { if (t.id === id) { task = t; phase = ph; } }));
      if (!task) return;
      task.done = checked;
      let log = (S.data.completedLog || []).filter(x => x.id !== id);
      if (checked) log.push({ id, title: task.title, at: Date.now(), role: r.role });
      save({ roadmap: r, completedLog: log.slice(-300) });
      if (checked) {
        addActivity('task', `Finished: ${task.title}`);
        if (phase.tasks.every(t => t.done)) { addActivity('milestone', `Milestone reached: ${phase.focus}`); toast(`Milestone reached: ${phase.focus} 🎉`, 'success'); }
      }
      document.dispatchEvent(new CustomEvent('wp:nav'));
      const y = scrollY; draw(); scrollTo({ top: y });
    }

    if (params.get('build') && (!S.data.roadmap || S.data.roadmap.role !== (S.data.gap?.role || role))) { role = S.data.gap?.role || role; root.innerHTML = head + setup(true); bindSetup(); return; }
    draw();
  },
};
