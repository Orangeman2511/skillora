// Progress: what you've done, how your scores are moving, and an AI check-in. No points or levels.
import { S, save, addActivity, goal, roadmapPct } from '../state.js';
import { esc, thinking, errorBox, intro, ago } from '../ui.js';
import { makeChart } from '../render.js';
import * as api from '../api.js';

export default {
  title: 'Progress',
  async render(root) {
    const d = S.data;
    const assess = d.assessments || [], iv = d.interviews || [];
    const avgA = assess.length ? Math.round(assess.reduce((a, b) => a + b.score, 0) / assess.length) : null;
    const avgI = iv.length ? (iv.reduce((a, b) => a + b.score, 0) / iv.length).toFixed(1) : null;
    const weekAgo = Date.now() - 7 * 864e5;
    const activeThisWeek = (d.activeDays || []).filter(x => new Date(x).getTime() > weekAgo).length;
    const milestones = (d.roadmap?.phases || []).filter(p => p.tasks.length && p.tasks.every(t => t.done));

    root.innerHTML = `
      ${intro('Your progress', 'Everything you have done in one place: roadmap progress, skill scores, interview practice and recent activity. Ask for a weekly check-in to get honest feedback on what to focus on next.', 'var(--blue)')}
      ${S.user.guest ? '<p class="guest-note" style="margin:0 0 16px">Guest mode: progress is only kept until you close this tab.</p>' : ''}
      <div class="stats">
        <div class="stat" style="--c:var(--pink)"><b>${Math.round(roadmapPct())}%</b><span>roadmap done</span></div>
        <div class="stat" style="--c:var(--teal)"><b>${(d.completedLog || []).length}</b><span>tasks finished</span></div>
        <div class="stat" style="--c:var(--violet)"><b>${avgA != null ? avgA + '%' : '–'}</b><span>average skill check</span></div>
        <div class="stat" style="--c:var(--blue)"><b>${d.gap ? d.gap.readiness + '%' : '–'}</b><span>job readiness</span></div>
        <div class="stat" style="--c:var(--green)"><b>${avgI ?? '–'}</b><span>average interview (/10)</span></div>
        <div class="stat" style="--c:var(--amber)"><b>${activeThisWeek}</b><span>active days this week</span></div>
      </div>
      <div class="panel" id="insight"></div>
      <div class="grid-2 mt">
        <div class="panel"><h3>Skill profile</h3><div class="chart-box sm" id="c-skills"></div></div>
        <div class="panel"><h3>Scores over time</h3><div class="chart-box sm" id="c-scores"></div></div>
      </div>
      <div class="grid-2 mt">
        <div class="panel"><h3>Milestones reached</h3>${milestones.length ? `<ul class="history-list">${milestones.map(m => `<li><span>${esc(m.focus)}</span><b style="color:var(--green)">✓</b></li>`).join('')}</ul>` : `<p class="faint" style="margin-top:8px">Finish every task in a roadmap phase to reach its milestone.${d.roadmap ? '' : ' <a href="#/roadmap">Create your roadmap</a>.'}</p>`}</div>
        <div class="panel"><h3>Recent activity</h3>${(d.activity || []).length ? `<ul class="feed">${d.activity.slice(0, 10).map(a => `<li><time>${ago(a.t)}</time><span>${esc(a.text)}</span></li>`).join('')}</ul>` : '<p class="faint">Nothing yet.</p>'}</div>
      </div>`;

    const lv = { Beginner: 30, Intermediate: 55, Advanced: 80 };
    const measured = d.skillScores || {}, self = Object.fromEntries((d.profile.skills || []).map(s => [s.name, lv[s.level] || 30]));
    const keys = [...new Set([...Object.keys(measured), ...Object.keys(self)])].slice(0, 10);
    const sk = root.querySelector('#c-skills');
    if (keys.length >= 3) makeChart(sk, { type: 'radar', data: { labels: keys, datasets: [
      { label: 'Measured', data: keys.map(k => measured[k] ?? 0), borderColor: '#7B5CFF', backgroundColor: 'rgba(123,92,255,.18)', pointBackgroundColor: '#7B5CFF', borderWidth: 2 },
      { label: 'Self-rated', data: keys.map(k => self[k] ?? 0), borderColor: '#12D6D9', backgroundColor: 'rgba(18,214,217,.1)', pointBackgroundColor: '#12D6D9', borderWidth: 2, borderDash: [4, 4] },
    ] }, options: { scales: { r: { min: 0, max: 100, ticks: { display: false } } }, plugins: { legend: { position: 'bottom' } } } });
    else sk.innerHTML = '<p class="faint">Add skills to your profile or take a <a href="#/skills">skills check</a>.</p>';

    const pts = [...assess.map(a => ({ t: a.date, a: a.score })), ...(d.gapHistory || []).map(g => ({ t: g.at, r: g.readiness })), ...iv.map(i => ({ t: i.at, i: i.score * 10 }))].sort((x, y) => x.t - y.t);
    const sc = root.querySelector('#c-scores');
    if (pts.length >= 2) makeChart(sc, { type: 'line', data: { labels: pts.map(p => new Date(p.t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })), datasets: [
      { label: 'Skill check %', data: pts.map(p => p.a ?? null), borderColor: '#7B5CFF', backgroundColor: '#7B5CFF', spanGaps: true, tension: .35 },
      { label: 'Readiness %', data: pts.map(p => p.r ?? null), borderColor: '#3D8EF0', backgroundColor: '#3D8EF0', spanGaps: true, tension: .35 },
      { label: 'Interview ×10', data: pts.map(p => p.i ?? null), borderColor: '#17C48C', backgroundColor: '#17C48C', spanGaps: true, tension: .35 },
    ] }, options: { scales: { y: { min: 0, max: 100 }, x: { grid: { display: false } } }, plugins: { legend: { position: 'bottom' } } } });
    else sc.innerHTML = '<p class="faint">Take skill checks and mock interviews to see your trend.</p>';

    const box = root.querySelector('#insight');
    function drawInsight() {
      const ins = d.insight;
      box.innerHTML = ins ? `<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><h3 style="max-width:60ch">${esc(ins.headline)}</h3><button class="btn btn-soft btn-sm" id="ins">Refresh</button></div>
        <div class="grid-2 mt"><div><b>Wins</b><ul class="insight">${ins.wins.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div><div><b>Focus next week</b><ul class="insight">${ins.focus.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div></div>
        <p class="first-step">${esc(ins.nudge)}</p><p class="stamp" style="margin-top:6px">${ago(ins.at)}</p>`
        : `<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><div><h3>Weekly check-in</h3><p class="muted" style="margin-top:4px">An honest read of your progress and what to focus on next.</p></div><button class="btn btn-grad" id="ins">Get my check-in</button></div>`;
      box.querySelector('#ins').onclick = getInsight;
    }
    async function getInsight() {
      box.innerHTML = '';
      const t = thinking('Reviewing your week…', ['Reading your activity…']);
      box.appendChild(t.el);
      try {
        const stats = { goal: goal(), roadmapPercent: Math.round(roadmapPct()), tasksDone: (d.completedLog || []).length, recentTasks: (d.completedLog || []).slice(-6).map(x => x.title), assessments: assess.slice(-3).map(a => ({ role: a.role, score: a.score, perSkill: a.perSkill })), readiness: d.gap?.readiness, biggestGap: d.gap?.identifiedGap, interviews: iv.slice(-5).map(i => i.score), activeDaysThisWeek: activeThisWeek };
        const ins = await api.task('insight', { stats });
        ins.at = Date.now();
        save({ insight: ins });
        addActivity('insight', 'Got a weekly check-in');
        drawInsight();
      } catch (e) { box.innerHTML = ''; box.appendChild(errorBox(e.message, getInsight)); }
      finally { t.stop(); }
    }
    drawInsight();
  },
};
