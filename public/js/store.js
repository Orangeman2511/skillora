// Two stores with the same interface:
// - serverStore: signed-in users. Profile, progress and chats are saved on the Skillora server.
// - memoryStore: guests. Nothing is written anywhere; it all disappears when the tab closes.
async function j(url, opts = {}) {
  const r = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opts });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.error || `Request failed (${r.status})`), { status: r.status });
  return body;
}

function emitter() {
  const ls = new Set();
  return { on: (cb) => (ls.add(cb), () => ls.delete(cb)), emit: (v) => ls.forEach(cb => cb(v)) };
}

export function serverStore() {
  const ev = emitter();
  const refresh = async () => { try { ev.emit((await j('/api/chats')).chats); } catch { /* ignore */ } };
  return {
    kind: 'server',
    async loadData() { return (await j('/api/data')).data; },
    async saveData(patch, keepalive = false) { await j('/api/data', { method: 'PATCH', body: JSON.stringify(patch), keepalive }); },
    watchChats(cb) { const off = ev.on(cb); refresh(); return off; },
    async getChat(id) { try { return (await j('/api/chats/' + id)).chat; } catch { return null; } },
    async saveChat(chat) { await j('/api/chats/' + chat.id, { method: 'PUT', body: JSON.stringify(chat) }); refresh(); },
    async deleteChat(id) { await j('/api/chats/' + id, { method: 'DELETE' }); refresh(); },
  };
}

export function memoryStore() {
  const ev = emitter();
  return {
    kind: 'guest',
    async loadData() { return null; },
    async saveData() { /* guests: never stored */ },
    watchChats(cb) { const off = ev.on(cb); cb([]); return off; },
    async getChat() { return null; },
    async saveChat() { /* not stored */ },
    async deleteChat() {},
  };
}

export const auth = {
  me: () => j('/api/auth/me'),
  signup: (b) => j('/api/auth/signup', { method: 'POST', body: JSON.stringify(b) }),
  login: (b) => j('/api/auth/login', { method: 'POST', body: JSON.stringify(b) }),
  forgot: (b) => j('/api/auth/forgot', { method: 'POST', body: JSON.stringify(b) }),
  reset: (b) => j('/api/auth/reset', { method: 'POST', body: JSON.stringify(b) }),
  logout: () => j('/api/auth/logout', { method: 'POST' }),
};
