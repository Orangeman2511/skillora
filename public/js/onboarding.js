// Questions for new users: studies, interests, skills, goal (any career or "not sure"), time and style.
import { S, save, addActivity } from './state.js';
import { esc, toast } from './ui.js';
import { careerInput } from './careers.js';

const INTERESTS = {
  'Tech & building': ['Coding', 'Artificial Intelligence', 'Web & Apps', 'Gaming', 'Robotics', 'Cybersecurity', 'Data & Numbers'],
  'Creative': ['Drawing & Design', 'Writing', 'Music', 'Film & Video', 'Fashion', 'Photography', 'Acting & Performing'],
  'People & society': ['Helping people', 'Teaching', 'Law & Justice', 'Politics & Policy', 'Social causes', 'Psychology'],
  'Science & health': ['Biology', 'Medicine & Health', 'Physics', 'Chemistry', 'Environment', 'Space'],
  'Business & money': ['Business & Startups', 'Finance & Investing', 'Marketing', 'Sales', 'Economics'],
  'Active & outdoors': ['Sports & Fitness', 'Travel', 'Aviation', 'Defence & Uniform services', 'Cooking', 'Agriculture'],
};
const SKILLS = {
  'Technical': ['Python', 'Java', 'C/C++', 'JavaScript', 'HTML & CSS', 'SQL', 'Excel', 'Data analysis', 'Machine Learning', 'Git'],
  'Creative': ['Figma', 'Photoshop / Canva', 'Video editing', 'Drawing', 'Creative writing', 'Photography'],
  'Academic': ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Accounting', 'Economics', 'English', 'General knowledge'],
  'People': ['Public speaking', 'Communication', 'Leadership', 'Teamwork', 'Problem solving', 'Negotiation'],
};
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
export const PLAN_LENGTHS = [[4, '1 month'], [8, '2 months'], [12, '3 months'], [24, '6 months'], [36, '9 months'], [52, '1 year']];
const STEPS = ['About you', 'Interests', 'Skills', 'Your goal', 'Last details'];

export function startOnboarding(onDone) {
  const root = document.getElementById('onboarding');
  const prev = S.data.profile || {};
  const p = {
    name: prev.name || S.user?.name || '', education: prev.education || 'Undergraduate (college)', stream: prev.stream || '', year: prev.year || '2nd year',
    interests: [...(prev.interests || [])], skills: [...(prev.skills || [])], goal: prev.goal || '', hours: prev.hours || 10, weeks: prev.weeks || 12,
    style: prev.style || 'A mix', location: prev.location || 'India', notes: prev.notes || '',
  };
  let step = 0;

  const chipGroup = (groups, selected, id) => `<div id="${id}">${Object.entries(groups).map(([g, items]) => `<p class="chip-group-title">${g}</p><div class="chips" style="margin-top:8px">${items.map(i => `<button type="button" class="chip" aria-pressed="${selected.includes(i)}" data-v="${esc(i)}">${esc(i)}</button>`).join('')}</div>`).join('')}</div>`;

  const views = [
    () => `<h2>Let's get to know you</h2>
      <p class="ob-sub">Skillora tailors every suggestion to your stage of study, so a Class 12 student and a final-year graduate get different advice.</p>
      <div class="ob-body">
        <div class="field"><label for="ob-name">Your name</label><input class="input" id="ob-name" value="${esc(p.name)}" placeholder="First name"></div>
        <div class="row">
          <div class="field"><label for="ob-edu">Where are you now?</label><select class="select" id="ob-edu">${['Class 9-10', 'Class 11-12', 'Diploma', 'Undergraduate (college)', 'Postgraduate', 'Graduated, looking for work', 'Working, want to switch'].map(o => `<option ${o === p.education ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
          <div class="field"><label for="ob-stream">Stream or course</label><input class="input combo-input" id="ob-stream" data-combo="streams" value="${esc(p.stream)}" placeholder="Search, e.g. Commerce, B.Tech CSE, BA"></div>
          <div class="field"><label for="ob-year">Year</label><select class="select" id="ob-year">${['1st year', '2nd year', '3rd year', '4th year', '5th year', 'Final year', 'Not applicable'].map(o => `<option ${o === p.year ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
        </div>
      </div>`,
    () => `<h2>What do you enjoy?</h2>
      <p class="ob-sub">Pick everything that sounds interesting, even if you have never tried it. Interests matter as much as marks when choosing a career.</p>
      <div class="ob-body">${chipGroup(INTERESTS, p.interests, 'ob-interests')}<p class="faint" id="ob-count">${p.interests.length} selected</p></div>`,
    () => `<h2>What can you already do?</h2>
      <p class="ob-sub">Tap once for beginner, twice for intermediate, three times for advanced, and a fourth time to remove. A rough guess is fine; you can take a proper skill check later.</p>
      <div class="ob-body">
        <div class="legend"><span><i style="background:var(--teal-soft);border:2px solid var(--teal)"></i>Beginner</span><span><i style="background:var(--blue-soft);border:2px solid var(--blue)"></i>Intermediate</span><span><i style="background:var(--violet)"></i>Advanced</span></div>
        <p class="skills-need" id="ob-need" hidden>Select at least one skill to continue. Beginner level is fine.</p>
        <div id="ob-skills"></div>
        <div class="row" id="ob-add" style="grid-template-columns:1fr auto"><input class="input" id="ob-custom" placeholder="Another skill? Type it, e.g. Guitar, Tally, AutoCAD"><button class="btn btn-soft" type="button" id="ob-add-btn">+ Add skill</button></div>
      </div>`,
    () => `<h2>Where do you want to go?</h2>
      <p class="ob-sub">Type any career in the world, pick a popular one, or choose “Not sure yet” and Skillora will suggest careers that fit you.</p>
      <div class="ob-body">
        <div class="field"><label for="ob-goal">Dream career</label>${careerInput('ob-goal', p.goal === 'Not sure yet' ? '' : p.goal)}</div>
        <div class="chips" id="ob-quick">${['Not sure yet', 'Software Engineer', 'Doctor (MBBS)', 'Data Scientist', 'Chartered Accountant (CA)', 'UI/UX Designer', 'Lawyer / Advocate', 'IAS Officer', 'Digital Marketer', 'Commercial Pilot', 'Psychologist', 'Entrepreneur / Startup Founder'].map(g => `<button type="button" class="chip" aria-pressed="${p.goal === g}" data-v="${esc(g)}">${esc(g)}</button>`).join('')}</div>
        <div class="row">
          <div class="field"><label for="ob-hours">Hours you can give each week</label><div class="range-val grad-text" id="ob-hours-v">${p.hours} hrs</div><input type="range" class="range" id="ob-hours" min="2" max="40" value="${p.hours}"></div>
          <div class="field"><span class="label">Plan length <span class="hint">(up to 1 year)</span></span><div class="chips" id="ob-weeks">${PLAN_LENGTHS.map(([w, l]) => `<button type="button" class="chip" aria-pressed="${p.weeks === w}" data-v="${w}">${l}</button>`).join('')}</div></div>
        </div>
      </div>`,
    () => `<h2>Last details</h2>
      <p class="ob-sub">These help Skillora pick resources you'll actually use and opportunities near you.</p>
      <div class="ob-body">
        <div class="field"><span class="label">How do you learn best?</span><div class="chips" id="ob-style">${['Watching videos', 'Reading', 'Doing projects', 'A mix'].map(s => `<button type="button" class="chip" aria-pressed="${p.style === s}" data-v="${s}">${s}</button>`).join('')}</div></div>
        <div class="field"><label for="ob-loc">City and country</label><input class="input" id="ob-loc" value="${esc(p.location)}" placeholder="e.g. Pune, India"></div>
        <div class="field"><label for="ob-notes">Anything else? <span class="hint">Optional</span></label><textarea class="textarea" id="ob-notes" placeholder="e.g. I want a remote internship by summer, I'm weak at maths, my parents want me to do engineering">${esc(p.notes)}</textarea></div>
      </div>`,
  ];

  function renderSkills() {
    const box = root.querySelector('#ob-skills'); if (!box) return;
    const extra = p.skills.map(s => s.name).filter(n => !Object.values(SKILLS).flat().includes(n));
    const groups = { ...SKILLS, ...(extra.length ? { 'Your own': extra } : {}) };
    box.innerHTML = Object.entries(groups).map(([g, items]) => `<p class="chip-group-title">${g}</p><div class="chips" style="margin-top:8px">${items.map(name => {
      const s = p.skills.find(x => x.name === name);
      return `<button type="button" class="chip" ${s ? `data-level="${s.level}"` : ''} data-v="${esc(name)}">${esc(name)}${s ? `<span class="lvl">${s.level}</span>` : ''}</button>`;
    }).join('')}</div>`).join('');
  }

  function collect() {
    const v = (id) => root.querySelector(id)?.value?.trim();
    if (step === 0) { p.name = v('#ob-name') || ''; p.education = v('#ob-edu'); p.stream = v('#ob-stream') || ''; p.year = v('#ob-year'); }
    if (step === 3) { const g = v('#ob-goal'); if (g) p.goal = g; else if (p.goal !== 'Not sure yet') p.goal = ''; }
    if (step === 2) { const extra = v('#ob-custom'); if (extra && !p.skills.find(x => x.name.toLowerCase() === extra.toLowerCase())) p.skills.push({ name: extra.slice(0, 40), level: 'Beginner' }); }
    if (step === 4) { p.location = v('#ob-loc') || 'India'; p.notes = v('#ob-notes') || ''; }
  }

  function render() {
    root.innerHTML = `
      <aside class="ob-rail">
        <span class="brand"><img src="/img/logo.png" alt=""><span>Skillora</span></span>
        <ol class="ob-steps">${STEPS.map((s, i) => `<li class="${i < step ? 'done' : i === step ? 'now' : ''}"><i>${i < step ? '✓' : i + 1}</i>${s}</li>`).join('')}</ol>
        <p class="ob-note">Takes about two minutes. You can change your answers any time from your profile.</p>
      </aside>
      <div class="ob-main"><form id="ob-form" novalidate>${views[step]()}
        <div class="ob-nav">${step ? '<button type="button" class="btn btn-outline" id="ob-back">Back</button>' : '<span></span>'}
        <button type="submit" class="btn ${step === STEPS.length - 1 ? 'btn-grad' : 'btn-dark'}">${step === STEPS.length - 1 ? 'Show my careers' : 'Continue'}</button></div>
      </form></div>`;
    renderSkills();
    bind();
    window.scrollTo({ top: 0 });
  }

  function bind() {
    root.querySelector('#ob-back')?.addEventListener('click', () => { collect(); step--; render(); });
    root.querySelector('#ob-form').addEventListener('submit', (e) => {
      e.preventDefault();
      collect();
      if (step === 0 && !p.name) return toast('Add your name so your mentor knows what to call you.', 'error');
      if (step === 1 && !p.interests.length) return toast('Pick at least one interest. It is fine to guess.', 'error');
      if (step === 2 && !p.skills.length) {
        const n = root.querySelector('#ob-need'); if (n) { n.hidden = false; n.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 300 }); }
        return toast('Select at least one skill to continue. Beginner level is fine.', 'error');
      }
      if (step === 3 && !p.goal) p.goal = 'Not sure yet';
      if (step < STEPS.length - 1) { step++; return render(); }
      const isNew = !S.data.onboarded;
      save({ profile: p, onboarded: true, goalRole: p.goal !== 'Not sure yet' ? p.goal : '' });
      if (isNew) addActivity('profile', 'Created your profile');
      onDone(isNew);
    });
    root.querySelector('#ob-interests')?.addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      const v = b.dataset.v;
      p.interests = p.interests.includes(v) ? p.interests.filter(x => x !== v) : [...p.interests, v];
      b.setAttribute('aria-pressed', p.interests.includes(v));
      root.querySelector('#ob-count').textContent = `${p.interests.length} selected`;
    });
    root.querySelector('#ob-skills')?.addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      const name = b.dataset.v, s = p.skills.find(x => x.name === name);
      if (!s) p.skills.push({ name, level: LEVELS[0] });
      else if (s.level === LEVELS[2]) p.skills = p.skills.filter(x => x.name !== name);
      else s.level = LEVELS[LEVELS.indexOf(s.level) + 1];
      renderSkills();
      const need = root.querySelector('#ob-need'); if (need && p.skills.length) need.hidden = true;
    });
    // "+ Add skill" only adds a skill. "Continue" always moves to the next step.
    const addSkill = () => {
      const inp = root.querySelector('#ob-custom'), name = inp.value.trim().slice(0, 40);
      if (!name) return inp.focus();
      if (!p.skills.find(x => x.name.toLowerCase() === name.toLowerCase())) p.skills.push({ name, level: 'Beginner' });
      inp.value = ''; renderSkills(); inp.focus();
      toast(`Added “${name}” as Beginner. Tap it to change the level.`);
    };
    root.querySelector('#ob-add-btn')?.addEventListener('click', addSkill);
    root.querySelector('#ob-custom')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } });
    root.querySelector('#ob-quick')?.addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      p.goal = b.dataset.v;
      root.querySelector('#ob-goal').value = p.goal === 'Not sure yet' ? '' : p.goal;
      root.querySelectorAll('#ob-quick .chip').forEach(x => x.setAttribute('aria-pressed', x === b));
    });
    root.querySelector('#ob-goal')?.addEventListener('input', () => root.querySelectorAll('#ob-quick .chip').forEach(x => x.setAttribute('aria-pressed', 'false')));
    const hours = root.querySelector('#ob-hours');
    hours?.addEventListener('input', () => { p.hours = +hours.value; root.querySelector('#ob-hours-v').textContent = `${p.hours} hrs`; });
    const single = (id, key, num) => root.querySelector(id)?.addEventListener('click', (e) => {
      const b = e.target.closest('.chip'); if (!b) return;
      p[key] = num ? +b.dataset.v : b.dataset.v;
      root.querySelectorAll(id + ' .chip').forEach(x => x.setAttribute('aria-pressed', x === b));
    });
    single('#ob-weeks', 'weeks', true);
    single('#ob-style', 'style');
  }
  render();
}
