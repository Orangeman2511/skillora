// Skills & gaps: an AI-written skill check, then a gap analysis against the target career.
import { S, save, addActivity, goal } from '../state.js';
import { esc, thinking, errorBox, intro, toast } from '../ui.js';
import { makeChart, md, mdInline } from '../render.js';
import { careerInput } from '../careers.js';
import * as api from '../api.js';

export default {
  title: 'Skills & gaps',
  async render(root) {
    let role = S.data.gap?.role || goal() || '';
    root.innerHTML = `
      ${intro('Check your skills and find the gaps', 'Take a quick 8-question check written for your chosen career, then see your job-readiness and exactly which skills to work on first. Your results feed your roadmap automatically.', 'var(--violet)')}
      <div class="panel">
        <div class="toolbar">
          <div class="field"><label for="sk-role">Career</label>${careerInput('sk-role', role)}</div>
          <button class="btn btn-grad" id="quiz-btn">Take the skill check</button>
          <button class="btn btn-dark" id="gap-btn">Analyse my gaps</button>
        </div>
      </div>
      <div id="stage" class="mt"></div>
      <div id="gap" class="mt"></div>`;
    const stage = root.querySelector('#stage'), gapBox = root.querySelector('#gap');
    const readRole = () => { role = root.querySelector('#sk-role').value.trim(); if (!role) toast('Type or pick a career first.', 'error'); return role; };
    root.querySelector('#quiz-btn').onclick = () => readRole() && loadQuiz();
    root.querySelector('#gap-btn').onclick = () => readRole() && runGap();

    // ---------------- quiz
    let quiz = [], idx = 0, answers = [];
    async function loadQuiz() {
      stage.innerHTML = '';
      const t = thinking(`Writing your ${role} skill check`, ['Choosing the key skills…', 'Matching your level…']);
      stage.appendChild(t.el);
      try {
        const avoid = (S.data.assessments || []).flatMap(a => a.questions || []).slice(-16);
        quiz = ((await api.task('quiz', { role, count: 8, avoid })).questions || []).filter(q => q.options?.length >= 2).slice(0, 8);
        if (!quiz.length) throw new Error('No questions came back. Try again.');
        idx = 0; answers = []; question();
        stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (e) { stage.innerHTML = ''; stage.appendChild(errorBox(e.message, loadQuiz)); }
      finally { t.stop(); }
    }
    function question() {
      const q = quiz[idx];
      stage.innerHTML = `<div class="panel quiz">
        <div class="q-progress">${quiz.map((_, i) => `<i class="${i < idx ? (answers[i] ? 'right' : 'wrong') : i === idx ? 'cur' : ''}"></i>`).join('')}</div>
        <div class="tags"><span class="tag t-violet">${esc(q.skill)}</span><span class="tag">${esc(q.difficulty || '')}</span><span class="faint">Question ${idx + 1} of ${quiz.length}</span></div>
        <div class="q-text md">${md(q.question)}</div>
        <div class="opts">${q.options.map((o, i) => `<button class="opt" data-i="${i}"><span class="k">${'ABCD'[i]}</span><span>${mdInline(o)}</span></button>`).join('')}</div>
        <div id="after"></div></div>`;
      stage.querySelectorAll('.opt').forEach(b => b.onclick = () => pick(+b.dataset.i));
    }
    function pick(i) {
      const q = quiz[idx], right = i === q.answerIndex;
      answers[idx] = right;
      stage.querySelectorAll('.opt').forEach((b, j) => { b.disabled = true; if (j === q.answerIndex) b.classList.add('right'); else if (j === i) b.classList.add('wrong'); });
      stage.querySelector('#after').innerHTML = `<div class="explain"><b>${right ? 'Correct.' : 'Not quite.'}</b> ${mdInline(q.explanation)}</div>
        <div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="btn btn-dark" id="next">${idx === quiz.length - 1 ? 'See my results' : 'Next question'}</button></div>`;
      const n = stage.querySelector('#next'); n.focus();
      n.onclick = () => { idx++; idx < quiz.length ? question() : results(); };
    }
    function results() {
      const per = {};
      quiz.forEach((q, i) => (per[q.skill] ||= []).push(answers[i] ? 100 : 0));
      const perSkill = Object.fromEntries(Object.entries(per).map(([k, v]) => [k, Math.round(v.reduce((a, b) => a + b, 0) / v.length)]));
      const score = Math.round(answers.filter(Boolean).length / quiz.length * 100);
      const scores = { ...(S.data.skillScores || {}) };
      for (const [k, v] of Object.entries(perSkill)) scores[k] = scores[k] == null ? v : Math.round(scores[k] * 0.4 + v * 0.6);
      save({ skillScores: scores, assessments: [...(S.data.assessments || []), { role, date: Date.now(), score, perSkill, questions: quiz.map(q => q.question.slice(0, 120)) }].slice(-30) });
      addActivity('assess', `Skill check for ${role}: ${score}%`);
      stage.innerHTML = `<div class="panel">
        <div class="grid-2">
          <div><p class="faint">${esc(role)} skill check</p><div class="score-big grad-text">${score}%</div>
            <p class="muted" style="margin-top:8px">${answers.filter(Boolean).length} of ${quiz.length} correct. ${score >= 75 ? 'Excellent: you are ahead of most students at your stage.' : score >= 45 ? 'A solid base with clear things to work on.' : 'A good starting point. The gap analysis below shows where to begin.'}</p></div>
          <div class="skillbars">${Object.entries(perSkill).map(([k, v]) => `<div class="skillbar"><span>${esc(k)}</span><span class="bar"><i class="${v < 50 ? 'low' : ''}" style="width:0" data-w="${v}"></i></span><b>${v}</b></div>`).join('')}</div>
        </div>
        <div class="actions"><button class="btn btn-grad" id="to-gap">Analyse my gaps now</button><button class="btn btn-outline" id="again">Take another check</button></div></div>`;
      requestAnimationFrame(() => requestAnimationFrame(() => stage.querySelectorAll('.bar i').forEach(i => i.style.width = i.dataset.w + '%')));
      stage.querySelector('#again').onclick = loadQuiz;
      stage.querySelector('#to-gap').onclick = runGap;
    }

    // ---------------- gap analysis
    async function runGap() {
      gapBox.innerHTML = '';
      const t = thinking(`Comparing you with what a ${role} needs`, ['Reading your skill check results…', 'Ranking the gaps by importance…']);
      gapBox.appendChild(t.el);
      gapBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      try {
        const assessments = (S.data.assessments || []).filter(a => a.role === role).slice(-3).map(a => ({ score: a.score, perSkill: a.perSkill }));
        const data = await api.task('gap', { role, assessments });
        Object.assign(data, { role, at: Date.now() });
        save({ gap: data, gapHistory: [...(S.data.gapHistory || []), { role, readiness: data.readiness, at: data.at }].slice(-20) });
        addActivity('gap', `Gap analysis for ${role}: ${data.readiness}% ready`);
        drawGap();
      } catch (e) { gapBox.innerHTML = ''; gapBox.appendChild(errorBox(e.message, runGap)); }
      finally { t.stop(); }
    }
    function drawGap() {
      const g = S.data.gap; if (!g) return;
      const pr = (p) => /high/i.test(p) ? 'hi' : /med/i.test(p) ? 'md' : 'lo';
      const sorted = [...g.gaps].sort((a, b) => (b.required - b.current) - (a.required - a.current));
      gapBox.innerHTML = `
        <div class="grid-2" style="grid-template-columns:minmax(0,1fr) minmax(0,1.6fr)">
          <div class="panel"><h3>Job readiness</h3><div class="gauge"><div class="chart-box" id="gauge" style="height:190px"></div><b>${g.readiness}%</b></div>
            <p class="faint" style="text-align:center">for ${esc(g.role)}</p><p class="muted mt">${esc(g.summary)}</p>
            <div class="tags mt">${g.strengths.map(s => `<span class="tag have">${esc(s)}</span>`).join('')}</div></div>
          <div class="panel"><h3>You now vs. what the career needs</h3><div class="chart-box" id="gapc"></div></div>
        </div>
        <div class="callout mt"><p><b>Biggest gap:</b> ${esc(g.identifiedGap)}<br><span style="opacity:.8">${esc(g.nextStep)}</span></p><a class="btn btn-grad" href="#/roadmap?build=1">Build my roadmap</a></div>
        <div class="panel mt"><h3>What to work on, in order</h3><div class="gap-list">${sorted.map(x => `
          <div class="gap-item"><div><b>${esc(x.skill)}</b> <span class="tag ${pr(x.priority)}">${esc(x.priority)} priority</span></div>
          <a class="btn btn-soft btn-sm" href="#/chat?q=${encodeURIComponent(`Help me improve ${x.skill} for becoming a ${g.role}. I'm at about ${x.current}/100. Give me a 2-week plan with free courses.`)}">Get a plan</a>
          <p>${esc(x.why)} <span class="faint">Now ${x.current} → needed ${x.required}</span></p></div>`).join('')}</div></div>`;
      makeChart(gapBox.querySelector('#gauge'), { type: 'doughnut', data: { datasets: [{ data: [g.readiness, 100 - g.readiness], backgroundColor: ['#3D8EF0', '#EAF2F8'], borderWidth: 0 }] }, options: { rotation: -90, circumference: 180, cutout: '74%', plugins: { legend: { display: false }, tooltip: { enabled: false } } } });
      makeChart(gapBox.querySelector('#gapc'), {
        type: 'bar',
        data: { labels: g.gaps.map(x => x.skill), datasets: [{ label: 'You now', data: g.gaps.map(x => x.current), backgroundColor: '#12D6D9', borderRadius: 6 }, { label: 'Needed', data: g.gaps.map(x => x.required), backgroundColor: '#7B5CFF', borderRadius: 6 }] },
        options: { scales: { y: { min: 0, max: 100 }, x: { grid: { display: false } } }, plugins: { legend: { position: 'bottom' } } },
      });
    }
    drawGap();
  },
};
