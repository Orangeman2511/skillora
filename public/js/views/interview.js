// Interview prep: AI asks a question for your career, scores your answer and shows a model answer.
import { S, save, addActivity, goal } from '../state.js';
import { esc, toast, thinking, errorBox, intro, ring, animateRings } from '../ui.js';
import { md } from '../render.js';
import { interviewResources, boardCards } from '../links.js';
import { careerInput } from '../careers.js';
import * as api from '../api.js';

const KINDS = ['Subject knowledge', 'Practical / problem solving', 'About your projects or experience', 'HR and personality'];

export default {
  title: 'Interview prep',
  async render(root) {
    let role = goal() || '', kind = KINDS[0], difficulty = 'Medium', current = null;
    function shell() {
      const hist = S.data.interviews || [];
      const avg = hist.length ? (hist.reduce((a, b) => a + b.score, 0) / hist.length).toFixed(1) : null;
      root.innerHTML = `
        ${intro('Practise interviews', 'Choose a career and question type. Skillora asks a realistic interview question; type your answer and get a score out of 10, what you did well, what to improve and a model answer.', 'var(--green)')}
        <div class="panel"><div class="toolbar">
          <div class="field"><label for="i-role">Career</label>${careerInput('i-role', role)}</div>
          <div class="field"><label for="i-kind">Question type</label><select class="select" id="i-kind">${KINDS.map(k => `<option ${k === kind ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
          <div class="field" style="min-width:130px;flex:.5"><label for="i-diff">Level</label><select class="select" id="i-diff">${['Easy', 'Medium', 'Hard'].map(d => `<option ${d === difficulty ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
          <button class="btn btn-grad" id="ask">Ask me a question</button>
        </div></div>
        <div id="stage" class="mt"></div>
        <div class="grid-2 mt">
          <div class="panel"><h3>Your practice${avg ? ` · average ${avg}/10` : ''}</h3>${hist.length ? `<ul class="history-list">${hist.slice().reverse().slice(0, 6).map(h => `<li><span>${esc(h.question.slice(0, 80))}${h.question.length > 80 ? '…' : ''}</span><b>${h.score}/10</b></li>`).join('')}</ul>` : '<p class="faint" style="margin-top:8px">Your answered questions and scores appear here.</p>'}</div>
          <div class="panel"><h3>Prep resources</h3><div class="boards">${boardCards(interviewResources(role || 'fresher'))}</div></div>
        </div>`;
      root.querySelector('#ask').onclick = () => {
        role = root.querySelector('#i-role').value.trim(); kind = root.querySelector('#i-kind').value; difficulty = root.querySelector('#i-diff').value;
        if (!role) return toast('Type or pick a career first.', 'error');
        ask();
      };
    }
    async function ask() {
      const st = root.querySelector('#stage');
      st.innerHTML = '';
      const t = thinking('Your interviewer is thinking…', ['Picking a topic…', 'Matching your level…']);
      st.appendChild(t.el);
      try {
        current = await api.task('interviewQ', { role, kind, difficulty, previous: (S.data.interviews || []).map(h => h.question.slice(0, 100)) });
        st.innerHTML = `<div class="panel">
          <div class="tags"><span class="tag t-teal">${esc(role)}</span><span class="tag">${esc(kind)}</span><span class="tag t-violet">${esc(current.skill)}</span></div>
          <div class="iv-q">${esc(current.question)}</div>
          <details class="hints"><summary>Need a hint?</summary><ul>${current.hints.map(h => `<li>${esc(h)}</li>`).join('')}</ul></details>
          <form id="af" class="mt"><textarea class="textarea" id="ans" rows="6" placeholder="Answer as you would say it in the interview."></textarea>
          <div class="actions"><button class="btn btn-dark" type="submit">Get feedback</button><button class="btn btn-outline" type="button" id="skip">Different question</button></div></form></div>`;
        st.querySelector('#ans').focus();
        st.querySelector('#skip').onclick = ask;
        st.querySelector('#af').onsubmit = (e) => { e.preventDefault(); evaluate(st.querySelector('#ans').value.trim()); };
      } catch (e) { st.innerHTML = ''; st.appendChild(errorBox(e.message, ask)); }
      finally { t.stop(); }
    }
    async function evaluate(answer) {
      if (answer.length < 15) return toast('Write at least two or three sentences so the feedback is useful.', 'error');
      const st = root.querySelector('#stage'), q = current;
      st.innerHTML = '';
      const t = thinking('Reviewing your answer…', ['Checking accuracy…', 'Looking at clarity…']);
      st.appendChild(t.el);
      try {
        const fb = await api.task('interviewEval', { role, question: q.question, answer });
        const score = Math.max(0, Math.min(10, fb.score));
        save({ interviews: [...(S.data.interviews || []), { question: q.question, role, score, at: Date.now() }].slice(-50) });
        addActivity('interview', `Mock interview answer: ${score}/10`);
        st.innerHTML = `<div class="panel">
          <p class="faint">${esc(q.question)}</p>
          <div class="fb-head mt"><div class="ring" style="width:100px;height:100px">${ring(score, 10, score >= 7 ? '#17C48C' : score >= 4 ? '#FFAE1A' : '#FF4F8B', 100, 10)}<b>${score}/10</b></div><p style="font-family:var(--f-display);font-size:1.25rem;font-weight:700;max-width:50ch">${esc(fb.verdict)}</p></div>
          <div class="fb-cols"><div><b>What worked</b><ul>${fb.strengths.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div><div><b>To make it stronger</b><ul>${fb.improve.map(s => `<li>${esc(s)}</li>`).join('')}</ul></div></div>
          <details class="mt" open><summary style="font-weight:700">A strong answer</summary><div class="md mt">${md(fb.modelAnswer)}</div></details>
          <div class="actions"><button class="btn btn-grad" id="next">Next question</button></div></div>`;
        animateRings(st);
        st.querySelector('#next').onclick = () => { shell(); ask(); };
      } catch (e) { st.innerHTML = ''; st.appendChild(errorBox(e.message, () => evaluate(answer))); }
      finally { t.stop(); }
    }
    shell();
  },
};
