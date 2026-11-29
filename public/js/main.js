import { S, defaultData, goal, roadmapPct, flush } from './state.js';
import { $, $$, esc, toast } from './ui.js';
import { initHero } from './hero.js';
import { serverStore, memoryStore, auth } from './store.js';
import { startOnboarding } from './onboarding.js';
import { ALL_CAREERS } from './careers.js';
import { initCombos } from './combo.js';
import { attachMeter, initEyes, check as checkPw, firstProblem } from './password.js';
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
import { PALETTE } from './render.js';

import chat from './views/chat.js';
import careers from './views/careers.js';
import skills from './views/skills.js';
import roadmap from './views/roadmap.js';
import opportunities from './views/opportunities.js';
import interview from './views/interview.js';
import progress from './views/progress.js';

const VIEWS = { chat, careers, skills, roadmap, opportunities, interview, progress };
const NAV = [
  ['chat', 'AI Mentor', 'var(--blue)', '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'],
  ['careers', 'Careers', 'var(--teal)', '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'],
  ['skills', 'Skills & gaps', 'var(--violet)', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
  ['roadmap', 'Roadmap', 'var(--pink)', '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h6a4 4 0 000-8h-4a4 4 0 010-8h6"/>'],
  ['opportunities', 'Opportunities', 'var(--amber)', '<path d="M12 2l2.9 6.9L22 10l-5.5 4.7L18 22l-6-3.8L6 22l1.5-7.3L2 10l7.1-1.1z"/>'],
  ['interview', 'Interview prep', 'var(--green)', '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>'],
  ['progress', 'Progress', 'var(--blue)', '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'],
];

// ------------------------------------------------------------ boot
async function boot() {
  try { S.config = await (await fetch('/api/config')).json(); } catch { S.config = {}; }
  initCombos();
  $$('.js-guest').forEach(b => b.onclick = () => startSession({ guest: true, name: '' }));
  $$('.js-scroll-signin').forEach(b => b.onclick = () => { window.scrollTo({ top: 0, behavior: 'smooth' }); $('#a-email').focus({ preventScroll: true }); $('#signin-box').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 500, delay: 300 }); });
  try {
    const r = await auth.me();               // existing session? verify it on the server now
    if (r.user) return startSession({ ...r.user });
  } catch { /* not signed in */ }
  showLanding();
}

function showLanding() {
  $('#boot').hidden = true; $('#app').hidden = true; $('#onboarding').hidden = true;
  $('#landing').hidden = false;
  document.title = 'Skillora · Your AI career mentor';
  initHero();
  buildMarquee();
  buildDemo();
  setupAuthForm();
}

function buildMarquee() {
  const m = $('#marquee'); if (m.children.length) return;
  const pick = ALL_CAREERS.filter((_, i) => i % 3 === 0).slice(0, 40);
  const html = pick.map((c, i) => `<span style="background:${PALETTE[i % 6]}1f;color:${['#08797b', '#1F5FB8', '#5236d6', '#c0245a', '#9a6300', '#0b7d58'][i % 6]}">${esc(c)}</span>`).join('');
  m.innerHTML = html + html;
}

// ------------------------------------------------------------ landing: "Ask anything" examples
const DEMOS = [
  { tag: 'Class 12 · Commerce', c: 'var(--blue)', q: "I'm in Class 12 Commerce. Can I become a Data Analyst?",
    a: 'Yes. Commerce students often do well in analytics because you already understand business numbers. You do not need an engineering degree; a B.Com, BBA or B.Sc with strong skills and projects is enough to start.',
    steps: ['Learn Excel and SQL (months 1–2)', 'Learn Power BI or Tableau dashboards (month 3)', 'Add basic statistics and Python (months 4–6)', 'Build 3 dashboard projects and apply for internships'],
    links: ['SWAYAM free courses', 'Internshala internships', 'Kaggle datasets'] },
  { tag: 'Class 12 · PCB', c: 'var(--pink)', q: 'How do I become a doctor after Class 12 PCB?',
    a: 'The route to an MBBS seat in India is through NEET-UG, the national medical entrance exam. MBBS takes about 5.5 years including a one-year internship, and you can then specialise through NEET-PG.',
    steps: ['Master NCERT Biology, Physics and Chemistry', 'Register for NEET-UG and take weekly mock tests', 'Choose colleges through MCC / state counselling', 'Complete MBBS and internship, then plan for PG'],
    links: ['NEET official site (NTA)', 'Medical counselling (MCC)', 'Free mock tests'] },
  { tag: '2nd year · B.A.', c: 'var(--violet)', q: 'I like drawing and apps. How do I start in UI/UX design?',
    a: 'UI/UX design suits you if you enjoy visuals and understanding people. Companies hire on portfolio, not degree, so a BA student can absolutely get in. Start small and show your process.',
    steps: ['Learn Figma basics with free tutorials (2 weeks)', 'Take a beginner UX course and learn user research', 'Redesign 3 apps you use as case studies', 'Publish your portfolio and enter design challenges'],
    links: ['Google UX Design (Coursera)', 'Behance portfolios', 'Unstop design challenges'] },
];
function buildDemo() {
  const qs = $('#demo-qs'), chat = $('#demo-chat');
  if (!qs || qs.children.length) return;
  qs.innerHTML = DEMOS.map((d, i) => `<button class="demo-q" style="--c:${d.c}" data-i="${i}" aria-pressed="${i === 0}"><span>${esc(d.tag)}</span><b>${esc(d.q)}</b></button>`).join('');
  const show = (i) => {
    const d = DEMOS[i];
    qs.querySelectorAll('.demo-q').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === i));
    chat.style.setProperty('--c', d.c);
    chat.innerHTML = `<div class="bubble-u">${esc(d.q)}</div>
      <div class="demo-ans"><img src="/img/logo.png" alt=""><div>
        <p>${esc(d.a)}</p>
        <ol class="demo-steps">${d.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        <div class="demo-links"><span class="livelinks-head"><span class="dot"></span>Live links found and checked</span><div class="tags">${d.links.map(l => `<span class="tag">${esc(l)}</span>`).join('')}</div></div>
      </div></div>
      <p class="demo-note">Example answer. In the app, answers are written for your profile and the links open real pages.</p>`;
  };
  qs.onclick = (e) => { const b = e.target.closest('.demo-q'); if (b) show(+b.dataset.i); };
  show(0);
}

// ------------------------------------------------------------ email + password sign-in
let mode = 'login';
function setupAuthForm() {
  const form = $('#auth-form'); if (form.dataset.ready) return; form.dataset.ready = '1';
  const msg = $('#a-msg'), name = $('#a-name'), btn = $('#a-submit'), pass = $('#a-pass'), meter = $('#a-meter');
  initEyes();
  attachMeter(pass, meter);
  $$('.auth-tabs button').forEach(t => t.onclick = () => {
    mode = t.dataset.mode;
    $$('.auth-tabs button').forEach(x => x.setAttribute('aria-selected', x === t));
    name.hidden = mode !== 'signup';
    $('#forgot-link').hidden = mode === 'signup';
    meter.hidden = mode !== 'signup';
    pass.placeholder = mode === 'signup' ? 'Create a strong password' : 'Password';
    btn.textContent = mode === 'signup' ? 'Create account' : 'Sign in';
    pass.autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
    msg.hidden = true;
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    msg.hidden = true;
    if (mode === 'signup' && !checkPw(pass.value).ok) {
      msg.textContent = 'Choose a stronger password: ' + lowerFirst(firstProblem(pass.value) || 'Avoid very common passwords') + '.';
      msg.hidden = false; pass.focus(); return;
    }
    btn.disabled = true;
    try {
      const body = { name: name.value.trim(), email: $('#a-email').value.trim(), password: pass.value };
      const r = mode === 'signup' ? await auth.signup(body) : await auth.login(body);
      toast(mode === 'signup' ? `Welcome to Skillora, ${r.user.name}!` : `Welcome back, ${r.user.name}.`, 'success');
      startSession(r.user);
    } catch (err) {
      msg.textContent = err.message; msg.hidden = false;
    } finally { btn.disabled = false; }
  };
  setupReset();
}

// ------------------------------------------------------------ forgot password (OTP)
function setupReset() {
  const loginForm = $('#auth-form'), form = $('#reset-form'), tabs = $('.auth-tabs');
  const email = $('#r-email'), step2 = $('#r-step2'), msg = $('#r-msg'), btn = $('#r-submit'), resend = $('#r-resend'), help = $('#r-help');
  let stage = 1, timer = null;
  attachMeter($('#r-pass'), $('#r-meter'));
  const match = $('#r-match');
  const showMatch = () => {
    const a = $('#r-pass').value, b = $('#r-pass2').value;
    match.hidden = !b;
    match.className = 'pw-match ' + (a === b ? 'ok' : 'bad');
    match.textContent = a === b ? '✓ Passwords match' : 'Passwords do not match yet';
  };
  $('#r-pass').addEventListener('input', showMatch);
  $('#r-pass2').addEventListener('input', showMatch);
  const show = (text, ok = false) => { msg.textContent = text; msg.hidden = false; msg.classList.toggle('ok', ok); };
  const countdown = () => {
    let s = 60; clearInterval(timer); resend.disabled = true; resend.hidden = false;
    timer = setInterval(() => { resend.textContent = s > 0 ? `Resend code in ${s--}s` : 'Resend code'; if (s < 0) { clearInterval(timer); resend.disabled = false; } }, 1000);
  };
  const open = () => {
    stage = 1; form.hidden = false; loginForm.hidden = true; tabs.hidden = true; step2.hidden = true; resend.hidden = true; msg.hidden = true;
    email.disabled = false; email.value = $('#a-email').value; btn.textContent = 'Send code';
    help.textContent = "Enter your account email and we'll send you a 6-digit code.";
    email.focus();
  };
  const close = () => { form.hidden = true; loginForm.hidden = false; tabs.hidden = false; clearInterval(timer); };
  async function sendCode() {
    btn.disabled = true; resend.disabled = true;
    try {
      const r = await auth.forgot({ email: email.value.trim() });
      stage = 2; step2.hidden = false; email.disabled = true; btn.textContent = 'Reset password';
      help.textContent = r.delivery === 'email'
        ? `If an account exists for ${email.value.trim()}, a code is on its way. Check your inbox and spam folder.`
        : 'Email is not set up on this server yet, so the code was printed in the server window (the Command Prompt running Skillora).';
      show(r.delivery === 'email' ? 'Code sent. It is valid for 10 minutes.' : 'Code created. It is valid for 10 minutes.', true);
      countdown();
      $('#r-code').focus();
    } catch (e) { show(e.message); resend.disabled = false; }
    finally { btn.disabled = false; }
  }
  $('#forgot-link').onclick = open;
  $('#r-back').onclick = close;
  resend.onclick = sendCode;
  $('#r-code').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); });
  form.onsubmit = async (e) => {
    e.preventDefault(); msg.hidden = true;
    if (stage === 1) return sendCode();
    const p1 = $('#r-pass').value, p2 = $('#r-pass2').value;
    if ($('#r-code').value.length !== 6) return show('Enter the 6-digit code from your email.');
    if (!checkPw(p1).ok) return show('Choose a stronger password: ' + lowerFirst(firstProblem(p1) || 'Avoid very common passwords') + '.');
    if (p1 !== p2) return show('The two passwords do not match.');
    btn.disabled = true;
    try {
      const r = await auth.reset({ email: email.value.trim(), code: $('#r-code').value, password: p1 });
      toast('Password changed. You are signed in.', 'success');
      clearInterval(timer);
      startSession(r.user);
    } catch (err) { show(err.message); }
    finally { btn.disabled = false; }
  };
}

// ------------------------------------------------------------ session
let unwatch = null;
async function startSession(user, verifiedAt) {
  S.user = user;
  S.verify = verifiedAt || null;
  S.store = user.guest ? memoryStore() : serverStore();
  $('#boot').hidden = false;
  let data = null;
  try { data = await S.store.loadData(); } catch (e) { toast('Could not load your saved data: ' + e.message, 'error'); }
  const base = defaultData(user);
  S.data = { ...base, ...(data || {}) };
  S.data.profile = { ...base.profile, ...(S.data.profile || {}) };
  $('#boot').hidden = true; $('#landing').hidden = true;
  if (!S.data.onboarded) return showOnboarding();
  showApp();
}

function showOnboarding() {
  $('#app').hidden = true;
  $('#onboarding').hidden = false;
  startOnboarding((isNew) => { $('#onboarding').hidden = true; showApp(isNew ? '#/careers?auto=1' : null); });
}

function showApp(hash) {
  $('#app').hidden = false;
  renderNav(); renderMe(); renderChatsPanel();
  unwatch?.();
  unwatch = S.store.watchChats(list => { chatsCache = list; renderChatList(); });
  const target = hash || (VIEWS[location.hash.replace(/^#\/?/, '').split('?')[0]] ? null : '#/chat');
  if (target && location.hash !== target) location.hash = target; // hashchange will route
  else route();
}

async function signOut() {
  if (!S.user.guest) { await flush(); try { await auth.logout(); } catch { /* ignore */ } }
  location.href = '/';
}

document.addEventListener('wp:goal', () => { renderTopbar(); renderNav(); });
document.addEventListener('wp:nav', () => renderNav());

// ------------------------------------------------------------ shell
function renderNav() {
  const pct = S.data.roadmap ? Math.round(roadmapPct()) : null;
  $('#nav').innerHTML = NAV.map(([id, label, c, icon]) => `<a href="#/${id}" data-id="${id}" style="--c:${c}"><i><svg viewBox="0 0 24 24">${icon}</svg></i>${label}${id === 'roadmap' && pct != null ? `<span class="tag" style="margin-left:auto">${pct}%</span>` : ''}</a>`).join('');
  markActive();
}
const markActive = () => { const id = current().id; $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.id === id)); };

let chatsCache = [];
function renderChatsPanel() {
  $('#chats').innerHTML = S.user.guest
    ? `<div class="chats-head"><span>Conversations</span></div><p class="guest-note">Guest mode: chats are not saved. Create a free account to keep your history.</p>`
    : `<div class="chats-head"><span>Conversations</span><button class="icon-btn" id="newchat" title="New conversation" aria-label="New conversation"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></div><ul class="chat-list" id="chat-list"></ul>`;
  $('#newchat')?.addEventListener('click', () => { location.hash = '#/chat?new=' + Date.now(); });
  $('#chat-list')?.addEventListener('click', async (e) => {
    const del = e.target.closest('[data-del]'); if (!del) return;
    e.preventDefault();
    await S.store.deleteChat(del.dataset.del);
    toast('Conversation deleted.');
    if (current().params.get('c') === del.dataset.del) location.hash = '#/chat';
  });
}
function renderChatList() {
  const ul = $('#chat-list'); if (!ul) return;
  const active = current().params.get('c');
  ul.innerHTML = chatsCache.length ? chatsCache.map(c => `<li class="${c.id === active ? 'active' : ''}"><a href="#/chat?c=${c.id}" title="${esc(c.title)}">${esc(c.title)}</a><button class="icon-btn" data-del="${c.id}" aria-label="Delete"><svg viewBox="0 0 24 24"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></li>`).join('') : '<li class="empty">Your saved conversations appear here.</li>';
}

function renderMe() {
  const u = S.user;
  const name = S.data?.profile?.name || u.name || 'Guest';
  const ok = '<svg viewBox="0 0 12 12"><circle cx="6" cy="6" r="6" fill="currentColor"/><path d="M3.5 6.2l1.7 1.7 3.3-3.6" stroke="#fff" stroke-width="1.5" fill="none"/></svg>';
  const status = u.guest ? '<span class="verify">Guest · nothing saved</span>'
    : `<span class="verify ok">${ok}Signed in · history saved</span><span class="faint" style="display:block;font-size:.74rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(u.email)}</span>`;
  $('#me').innerHTML = `
    <span class="av">${esc((name[0] || 'G').toUpperCase())}</span>
    <div class="who"><strong>${esc(name)}</strong>${status}</div>
    <div class="me-menu"><button class="icon-btn" id="me-btn" aria-label="Account menu"><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg></button>
      <div class="menu-pop" id="me-pop" hidden><button data-act="profile">Edit my answers</button><button data-act="out">${u.guest ? 'Exit guest mode' : 'Sign out'}</button></div></div>`;
  $('#me-btn').onclick = (e) => { e.stopPropagation(); $('#me-pop').hidden = !$('#me-pop').hidden; };
  $('#me-pop').onclick = (e) => { const a = e.target.closest('button')?.dataset.act; $('#me-pop').hidden = true; if (a === 'profile') showOnboarding(); if (a === 'out') signOut(); };
}
document.addEventListener('click', (e) => { if (!e.target.closest('.me-menu') && $('#me-pop')) $('#me-pop').hidden = true; });

function renderTopbar() {
  const g = goal();
  $('#topbar-right').innerHTML = `${S.user.guest ? '<span class="guest-pill">Guest mode</span>' : ''}${g ? `<a class="goal-pill" href="#/careers">Goal: <b>${esc(g)}</b></a>` : ''}`;
}

// ------------------------------------------------------------ router
function current() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  return { id: VIEWS[path] ? path : 'chat', params: new URLSearchParams(qs || '') };
}
let cleanup = null;
async function route() {
  if (!S.data?.onboarded || $('#app').hidden) return;
  const { id, params } = current();
  const view = VIEWS[id];
  cleanup?.(); cleanup = null;
  const root = $('#view');
  root.innerHTML = '';
  root.className = 'view'; void root.offsetWidth; root.className = 'view view-in';
  $('#view-title').textContent = view.title;
  document.title = `${view.title} · Skillora`;
  markActive(); renderTopbar(); renderChatList();
  $('#side').classList.remove('open');
  window.scrollTo({ top: 0 });
  try { cleanup = (await view.render(root, params)) || null; }
  catch (e) { console.error(e); root.innerHTML = `<div class="empty-state"><h3>This page hit a problem</h3><p>${esc(e.message)}</p></div>`; }
}
addEventListener('hashchange', route);
$('#menu-btn').addEventListener('click', (e) => { e.stopPropagation(); $('#side').classList.toggle('open'); });
document.addEventListener('click', (e) => { if (!e.target.closest('#side') && !e.target.closest('#menu-btn')) $('#side').classList.remove('open'); });

boot();
