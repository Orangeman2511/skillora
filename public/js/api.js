import { S, profilePayload } from './state.js';

const headers = () => ({ 'Content-Type': 'application/json', ...(S.user?.guest ? { 'x-guest': '1' } : {}) });

async function post(url, body) {
  const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: headers(), body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `Request failed (${r.status})`), { status: r.status });
  return j;
}

export const task = async (name, input = {}) => (await post('/api/task/' + name, { profile: profilePayload(), input })).data;
export const careerInfo = (career) => post('/api/career-info', { career, profile: profilePayload() });
export const opportunities = (kind, career) => post('/api/opportunities', { kind, career, profile: profilePayload() });

/** Streams the mentor's answer. handlers: onText, onLinksPending, onLinks, onFix */
export async function chat(messages, h) {
  const r = await fetch('/api/chat', {
    method: 'POST', credentials: 'same-origin', headers: headers(), signal: h.signal,
    body: JSON.stringify({ messages: messages.map(m => ({ role: m.role, text: m.text })), profile: profilePayload() }),
  });
  if (!r.ok || !r.body) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'The mentor could not answer.'); }
  const reader = r.body.getReader();
  const dec = new TextDecoder();
  let buf = '', err = null;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const line = buf.slice(0, i).split('\n').find(l => l.startsWith('data:'));
      buf = buf.slice(i + 2);
      if (!line) continue;
      const ev = JSON.parse(line.slice(5));
      if (ev.type === 'text') h.onText?.(ev.text);
      else if (ev.type === 'text-done') h.onTextDone?.(ev);
      else if (ev.type === 'links-pending') h.onLinksPending?.();
      else if (ev.type === 'links') h.onLinks?.(ev.links || []);
      else if (ev.type === 'fix') h.onFix?.(ev.fixes || []);
      else if (ev.type === 'error') err = ev.error;
    }
  }
  if (err) throw new Error(err);
}
