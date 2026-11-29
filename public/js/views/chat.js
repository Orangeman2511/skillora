// AI Mentor: answers stream in about 1-2 s. Live, link-checked resources arrive right after.
import { S, goal, addActivity } from '../state.js';
import { esc, toast, intro } from '../ui.js';
import { md, enhance, linkCards } from '../render.js';
import * as api from '../api.js';

const AVATAR = '<span class="avatar"><img src="/img/logo.png" alt=""></span>';

function suggestions() {
  const g = goal() || 'my dream career';
  return [
    ['Which careers suit me best, and why?', 'Based on your interests and skills', 'var(--teal)'],
    [`Find live competitions and hackathons for ${g}`, 'Searched on the web right now', 'var(--amber)'],
    [`Best free courses to start ${g}`, 'With links that are checked to work', 'var(--blue)'],
    [`What does a ${g} earn in India, and how do I get there?`, 'Salary, steps and exams', 'var(--violet)'],
    [`Draw my path to ${g} as a diagram`, 'A visual step-by-step route', 'var(--pink)'],
    ['Internships I can apply to this month', 'Matched to your field and city', 'var(--green)'],
  ];
}

export default {
  title: 'AI Mentor',
  async render(root, params) {
    let chatId = params.get('c');
    let chat = chatId ? await S.store.getChat(chatId) : null;
    if (chatId && !chat) chatId = null;
    let messages = chat?.messages || [];
    let controller = null;

    root.innerHTML = `
      <div class="chat">
        <div class="msgs" id="msgs" aria-live="polite"></div>
        <div class="composer">
          <form id="composer">
            <textarea id="prompt" rows="1" placeholder="Ask anything about careers, courses, exams, competitions, internships…" aria-label="Message"></textarea>
            <button class="send" type="submit" id="send" aria-label="Send"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
          </form>
          <p class="note">${S.user.guest ? 'Guest mode: this chat is not saved. ' : ''}Links are searched live and checked before they're shown. Always confirm deadlines on the official page.</p>
        </div>
      </div>`;
    const msgsEl = root.querySelector('#msgs'), input = root.querySelector('#prompt'), sendBtn = root.querySelector('#send');
    const autosize = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 180) + 'px'; };
    input.addEventListener('input', autosize);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); root.querySelector('#composer').requestSubmit(); } });

    function welcome() {
      const name = (S.data.profile.name || '').split(' ')[0] || 'there';
      msgsEl.innerHTML = `
        ${intro('Your AI career mentor', 'Ask anything about any career: what it involves, how to get in, salaries, exams, courses or opportunities. Answers are personalised to your profile, and useful links are found live on the web and checked before you see them.', 'var(--blue)')}
        <div class="welcome"><h2>Hi ${esc(name)}, what would you like to know?</h2><p>Try one of these or type your own question.</p>
        <div class="suggest">${suggestions().map(([t, s, c]) => `<button type="button" style="--c:${c}" data-q="${esc(t)}"><b>${esc(t)}</b><span>${esc(s)}</span></button>`).join('')}</div></div>`;
      msgsEl.querySelectorAll('[data-q]').forEach(b => b.onclick = () => send(b.dataset.q));
    }

    function aiBody(m) {
      return `<div class="md">${md(m.text)}</div>${m.links?.length ? `<div class="livelinks"><div class="livelinks-head"><span class="dot"></span>Live links, checked just now</div>${linkCards(m.links)}</div>` : ''}
        <div class="msg-meta"><button class="icon-btn" data-copy title="Copy" aria-label="Copy answer"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 012-2h8"/></svg></button></div>`;
    }
    function bubble(m) {
      const el = document.createElement('div');
      if (m.role === 'user') { el.className = 'msg user'; el.innerHTML = `<div class="bubble">${esc(m.text)}</div>`; return el; }
      el.className = 'msg ai';
      el.innerHTML = `${AVATAR}<div class="body">${aiBody(m)}</div>`;
      el.querySelector('[data-copy]').onclick = () => navigator.clipboard.writeText(m.text).then(() => toast('Copied.'));
      enhance(el.querySelector('.md'));
      return el;
    }
    function renderAll() {
      if (!messages.length) return welcome();
      msgsEl.innerHTML = '';
      messages.forEach(m => msgsEl.appendChild(bubble(m)));
      requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight }));
    }

    async function persist() {
      if (S.user.guest) return; // guests: never saved
      if (!chatId) chatId = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const title = (messages.find(m => m.role === 'user')?.text || 'Conversation').replace(/\s+/g, ' ').slice(0, 70);
      try { await S.store.saveChat({ id: chatId, title, messages: messages.slice(-60) }); } catch (e) { toast('Could not save this chat: ' + e.message, 'error'); }
      if (!location.hash.includes('c=' + chatId)) history.replaceState(null, '', '#/chat?c=' + chatId);
    }

    async function send(text) {
      text = text.trim();
      if (!text || controller) return;
      if (!messages.length) msgsEl.innerHTML = '';
      const um = { role: 'user', text };
      messages.push(um);
      msgsEl.appendChild(bubble(um));
      input.value = ''; autosize();

      const el = document.createElement('div');
      el.className = 'msg ai';
      el.innerHTML = `${AVATAR}<div class="body"><div class="md"><span class="typing"><i></i><i></i><i></i></span></div><div class="ll"></div></div>`;
      msgsEl.appendChild(el);
      el.scrollIntoView({ behavior: 'smooth', block: 'end' });
      const mdEl = el.querySelector('.md'), llEl = el.querySelector('.ll');

      controller = new AbortController();
      sendBtn.classList.add('stop');
      sendBtn.innerHTML = '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>';
      const am = { role: 'model', text: '', links: [] };
      let raf = 0;
      const paint = () => { raf = 0; mdEl.innerHTML = md(am.text); if (window.innerHeight + scrollY > document.body.scrollHeight - 240) window.scrollTo({ top: document.body.scrollHeight }); };
      try {
        await api.chat(messages, {
          signal: controller.signal,
          onText: (t) => { am.text += t; if (!raf) raf = requestAnimationFrame(paint); },
          onTextDone: () => { cancelAnimationFrame(raf); paint(); enhance(mdEl); },
          onLinksPending: () => { llEl.innerHTML = '<div class="livelinks"><div class="livelinks-head"><span class="typing"><i></i><i></i><i></i></span>Finding live links and checking they work…</div></div>'; },
          onFix: (fixes) => { fixes.forEach(f => { am.text = am.text.split(`(${f.from})`).join(`(${f.to})`); }); mdEl.innerHTML = md(am.text); enhance(mdEl); },
          onLinks: (links) => { am.links = links; llEl.innerHTML = links.length ? `<div class="livelinks"><div class="livelinks-head"><span class="dot"></span>Live links, checked just now</div>${linkCards(links)}</div>` : ''; },
        });
        if (!am.text) am.text = '_No answer came back. Please ask again._';
        messages.push(am);
        el.replaceWith(bubble(am));
        await persist();
        if (messages.filter(m => m.role === 'user').length === 1) addActivity('chat', 'Asked the AI mentor: ' + text.slice(0, 60));
      } catch (e) {
        cancelAnimationFrame(raf);
        if (e.name === 'AbortError') {
          if (am.text) { am.text += '\n\n_(stopped)_'; messages.push(am); el.replaceWith(bubble(am)); await persist(); } else { el.remove(); messages.pop(); }
        } else {
          el.remove(); messages.pop();
          input.value = text; autosize();
          toast(e.message, 'error', 7000);
          if (!messages.length) welcome();
        }
      } finally {
        controller = null;
        sendBtn.classList.remove('stop');
        sendBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
      }
    }

    root.querySelector('#composer').addEventListener('submit', (e) => { e.preventDefault(); controller ? controller.abort() : send(input.value); });
    renderAll();
    const q = params.get('q');
    if (q && !chatId) send(q); else input.focus({ preventScroll: true });
    return () => controller?.abort();
  },
};
