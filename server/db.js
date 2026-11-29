// Storage for signed-in users (profile, progress, chat history).
// - If MONGODB_URI is set (e.g. free MongoDB Atlas): data lives in MongoDB. Use this when hosting online.
// - Otherwise: a local JSON file at ./data/db.json. Perfect for running on your own computer.
import fs from 'node:fs';
import path from 'node:path';

const SAFE_KEY = /^[A-Za-z0-9_]{1,40}$/; // field names allowed in patches

// ---------------------------------------------------------------- JSON file backend
function jsonBackend() {
  const DIR = path.resolve(process.env.DATA_DIR || 'data');
  const FILE = path.join(DIR, 'db.json');
  fs.mkdirSync(DIR, { recursive: true });
  let db = { users: {} };
  try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* first run */ }
  db.users ||= {};
  let timer = null;
  const persist = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const tmp = FILE + '.tmp';
      fs.writeFile(tmp, JSON.stringify(db), (err) => {
        if (err) return console.error('[db] write failed', err.message);
        fs.rename(tmp, FILE, (e) => e && console.error('[db] rename failed', e.message));
      });
    }, 300);
  };
  const flush = () => { try { fs.writeFileSync(FILE, JSON.stringify(db)); } catch { /* ignore */ } };
  process.on('SIGINT', () => { flush(); process.exit(0); });
  process.on('SIGTERM', () => { flush(); process.exit(0); });
  const u = (sub) => db.users[sub];
  return {
    kind: `local file (${FILE})`,
    async upsertAccount(acc) {
      const rec = db.users[acc.sub] ||= { account: { createdAt: Date.now() }, data: {}, chats: {} };
      Object.assign(rec.account, acc, { lastLogin: Date.now() });
      for (const k of Object.keys(rec.account)) if (rec.account[k] === undefined) delete rec.account[k];
      persist();
    },
    async getAccount(sub) { return u(sub)?.account || null; },
    async findByEmail(email) { return Object.entries(db.users).find(([, r]) => r.account?.email === email)?.[0] || null; },
    async getData(sub) { return u(sub)?.data || {}; },
    async patchData(sub, patch) { const r = u(sub); if (!r) return false; Object.assign(r.data, patch, { updatedAt: Date.now() }); persist(); return true; },
    async listChats(sub) {
      return Object.values(u(sub)?.chats || {}).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 60).map(c => ({ id: c.id, title: c.title, updatedAt: c.updatedAt }));
    },
    async getChat(sub, id) { return u(sub)?.chats?.[id] || null; },
    async putChat(sub, chat) { const r = u(sub); if (!r) return; r.chats[chat.id] = { ...chat, updatedAt: Date.now() }; persist(); },
    async deleteChat(sub, id) { const r = u(sub); if (r) { delete r.chats[id]; persist(); } },
  };
}

// ---------------------------------------------------------------- MongoDB backend
async function mongoBackend(uri) {
  const { MongoClient } = await import('mongodb');
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const db = client.db(process.env.MONGODB_DB || 'skillora');
  const users = db.collection('users');
  const chats = db.collection('chats');
  await users.createIndex({ 'account.email': 1 }, { unique: true, sparse: true });
  await chats.createIndex({ sub: 1, updatedAt: -1 });
  return {
    kind: 'MongoDB',
    async upsertAccount(acc) {
      const { sub, ...rest } = acc;
      const set = { 'account.lastLogin': Date.now() };
      for (const [k, v] of Object.entries(rest)) set['account.' + k] = v;
      const unset = Object.fromEntries(Object.entries(rest).filter(([, v]) => v === undefined).map(([k]) => ['account.' + k, '']));
      for (const k of Object.keys(unset)) delete set[k];
      await users.updateOne({ _id: sub }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}), $setOnInsert: { 'account.createdAt': Date.now(), data: {} } }, { upsert: true });
    },
    async getAccount(sub) { return (await users.findOne({ _id: sub }, { projection: { account: 1 } }))?.account || null; },
    async findByEmail(email) { return (await users.findOne({ 'account.email': email }, { projection: { _id: 1 } }))?._id || null; },
    async getData(sub) { return (await users.findOne({ _id: sub }, { projection: { data: 1 } }))?.data || {}; },
    async patchData(sub, patch) {
      const set = { 'data.updatedAt': Date.now() };
      for (const [k, v] of Object.entries(patch)) if (SAFE_KEY.test(k)) set['data.' + k] = v;
      const r = await users.updateOne({ _id: sub }, { $set: set });
      return r.matchedCount > 0;
    },
    async listChats(sub) {
      return (await chats.find({ sub }, { projection: { id: 1, title: 1, updatedAt: 1 } }).sort({ updatedAt: -1 }).limit(60).toArray()).map(c => ({ id: c.id, title: c.title, updatedAt: c.updatedAt }));
    },
    async getChat(sub, id) { const c = await chats.findOne({ _id: `${sub}:${id}` }); return c ? { id: c.id, title: c.title, messages: c.messages, updatedAt: c.updatedAt } : null; },
    async putChat(sub, chat) { await chats.updateOne({ _id: `${sub}:${chat.id}` }, { $set: { sub, id: chat.id, title: chat.title, messages: chat.messages, updatedAt: Date.now() } }, { upsert: true }); },
    async deleteChat(sub, id) { await chats.deleteOne({ _id: `${sub}:${id}` }); },
  };
}

export let db = null;
export async function initDb() {
  if (process.env.MONGODB_URI) {
    try { db = await mongoBackend(process.env.MONGODB_URI); return db.kind; }
    catch (e) { console.error('\n  [db] Could not connect to MongoDB:', e.message, '\n  Falling back to the local file.\n'); }
  }
  db = jsonBackend();
  return db.kind;
}
export const cleanPatch = (patch) => Object.fromEntries(Object.entries(patch || {}).filter(([k]) => SAFE_KEY.test(k)));
