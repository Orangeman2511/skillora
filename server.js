import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ai from './server/gemini.js';
import { initDb, cleanPatch } from './server/db.js';
import * as store from './server/db.js';
import { mailConfigured, sendMail, resetEmail, verifyMail } from './server/mailer.js';
import * as links from './server/links.js';
import crypto from 'node:crypto';
import { hashPassword, checkPassword, issueSession, clearSession, sessionMiddleware, requireUser, requireAny } from './server/auth.js';
import { TASKS, clip, mentorSystem, linksPrompt, careerInfoPrompt, opportunitiesPrompt } from './server/prompts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
let aiStatus = { ok: false, message: 'Checking…' };
const dbProxy = new Proxy({}, { get: (_, k) => store.db[k] });
const db = dbProxy;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(sessionMiddleware);
app.use('/api/', rateLimit({
  windowMs: 60_000,
  limit: (req) => (req.user ? 80 : 40),
  keyGenerator: (req) => (req.user ? 'u:' + req.user.sub : 'ip:' + req.ip),
  standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many requests in one minute. Wait a moment and try again.' },
}));

function friendly(e) {
  if (e.status === 401 || e.status === 500) return e.message;
  if (e.status === 429) return 'The AI is busy (free-tier limit). Wait about 20 seconds and try again.';
  if (e.status === 504) return 'The AI took too long to respond. Try again.';
  return 'The AI could not answer just now. Try again in a moment.';
}

// ---------------- config + health ----------------
app.get('/api/config', (req, res) => res.json({
  ai: aiStatus,
}));
app.get('/api/health', async (req, res) => { aiStatus = await ai.selfTest(); res.json({ ai: aiStatus }); });

// ---------------- auth ----------------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Same rules as the sign-up form: 8+ chars, capital, small letter, number, symbol, not a very common password.
function passwordProblem(p) {
  if (p.length < 8) return 'Use at least 8 characters.';
  if (p.length > 128) return 'Use at most 128 characters.';
  if (!/[A-Z]/.test(p)) return 'Add a capital letter (A-Z).';
  if (!/[a-z]/.test(p)) return 'Add a small letter (a-z).';
  if (!/\d/.test(p)) return 'Add a number (0-9).';
  if (!/[^A-Za-z0-9]/.test(p)) return 'Add a symbol, like ! @ # or $.';
  if (/^(password|12345678|qwerty|abc12345|iloveyou|admin123|welcome1|india123)/i.test(p)) return 'That password is too common. Choose another.';
  return null;
}
const publicUser = (sub, acc) => ({ sub, email: acc.email, name: acc.name });
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error('[api]', e.message); res.status(500).json({ error: 'Something went wrong on the server. Try again.' }); });

app.post('/api/auth/signup', wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 120);
  const password = String(req.body?.password || '');
  if (!name) return res.status(400).json({ error: 'Enter your name.' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  const weak = passwordProblem(password);
  if (weak) return res.status(400).json({ error: 'Choose a stronger password. ' + weak });
  if (await db.findByEmail(email)) return res.status(409).json({ error: 'An account with this email already exists. Sign in instead.' });
  const sub = crypto.randomUUID();
  const { salt, hash } = hashPassword(password);
  await db.upsertAccount({ sub, email, name, salt, hash });
  await issueSession(res, req, { sub, email, name });
  res.json({ user: { sub, email, name } });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const sub = await db.findByEmail(email);
  const acc = sub && await db.getAccount(sub);
  if (!acc || !checkPassword(password, acc.salt, acc.hash)) return res.status(401).json({ error: 'Wrong email or password.' });
  await db.upsertAccount({ sub });
  await issueSession(res, req, publicUser(sub, acc));
  res.json({ user: publicUser(sub, acc) });
}));

app.get('/api/auth/me', wrap(async (req, res) => {
  if (!req.user) return res.json({ user: null });
  const acc = await db.getAccount(req.user.sub);
  if (!acc) { clearSession(res); return res.json({ user: null }); }
  res.json({ user: publicUser(req.user.sub, acc) });
}));
app.post('/api/auth/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });

// ---------------- forgot password: 6-digit OTP, valid 10 minutes, 5 tries ----------------
const otpHash = (sub, code) => crypto.createHash('sha256').update(`${sub}:${code}`).digest('hex');
const resetLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 15, keyGenerator: (req) => 'r:' + req.ip, message: { error: 'Too many attempts. Wait 15 minutes and try again.' } });

app.post('/api/auth/forgot', resetLimiter, wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  const delivery = mailConfigured() ? 'email' : 'console';
  const sub = await db.findByEmail(email);
  if (sub) {
    const acc = await db.getAccount(sub);
    if (acc.reset?.sentAt && Date.now() - acc.reset.sentAt < 60_000) {
      return res.status(429).json({ error: 'A code was sent less than a minute ago. Check your inbox (and spam) or wait a moment.' });
    }
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    await db.upsertAccount({ sub, reset: { hash: otpHash(sub, code), exp: Date.now() + 10 * 60_000, tries: 0, sentAt: Date.now() } });
    if (delivery === 'email') {
      try { await sendMail({ to: email, ...resetEmail(acc.name, code) }); }
      catch (e) { console.error('[mail]', e.message); return res.status(502).json({ error: 'Could not send the email right now. Try again in a minute.' }); }
    } else {
      console.log(`\n  ┌─────────────────────────────────────────────┐\n  │  PASSWORD RESET CODE for ${email.padEnd(19).slice(0, 19)} │\n  │  Code: ${code}   (valid for 10 minutes)          │\n  └─────────────────────────────────────────────┘\n  (Set GMAIL_USER + GMAIL_APP_PASSWORD in .env to email codes instead.)\n`);
    }
  }
  // Same answer whether or not the account exists, so emails can't be probed.
  res.json({ ok: true, delivery });
}));

app.post('/api/auth/reset', resetLimiter, wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const code = String(req.body?.code || '').replace(/\D/g, '');
  const password = String(req.body?.password || '');
  if (code.length !== 6) return res.status(400).json({ error: 'Enter the 6-digit code.' });
  const weak = passwordProblem(password);
  if (weak) return res.status(400).json({ error: 'Choose a stronger new password. ' + weak });
  const sub = await db.findByEmail(email);
  const acc = sub && await db.getAccount(sub);
  const r = acc?.reset;
  if (!r) return res.status(400).json({ error: 'No reset was requested for this email. Ask for a new code.' });
  if (Date.now() > r.exp) return res.status(400).json({ error: 'This code has expired. Ask for a new one.' });
  if (r.tries >= 5) return res.status(400).json({ error: 'Too many wrong tries. Ask for a new code.' });
  const ok = crypto.timingSafeEqual(Buffer.from(otpHash(sub, code)), Buffer.from(r.hash));
  if (!ok) {
    await db.upsertAccount({ sub, reset: { ...r, tries: r.tries + 1 } });
    const left = 4 - r.tries;
    return res.status(400).json({ error: left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Ask for a new code.' });
  }
  const { salt, hash } = hashPassword(password);
  await db.upsertAccount({ sub, salt, hash, reset: undefined });
  await issueSession(res, req, publicUser(sub, acc));
  res.json({ user: publicUser(sub, acc) });
}));

// ---------------- saved data (signed-in users only; guests are never stored) ----------------
app.get('/api/data', requireUser, wrap(async (req, res) => res.json({ data: await db.getData(req.user.sub) })));
app.patch('/api/data', requireUser, wrap(async (req, res) => res.json({ ok: await db.patchData(req.user.sub, cleanPatch(req.body)) })));
app.get('/api/chats', requireUser, wrap(async (req, res) => res.json({ chats: await db.listChats(req.user.sub) })));
app.get('/api/chats/:id', requireUser, wrap(async (req, res) => {
  const c = await db.getChat(req.user.sub, req.params.id);
  c ? res.json({ chat: c }) : res.status(404).json({ error: 'Conversation not found.' });
}));
app.put('/api/chats/:id', requireUser, wrap(async (req, res) => {
  const { title, messages } = req.body || {};
  await db.putChat(req.user.sub, { id: req.params.id.replace(/[^\w-]/g, '').slice(0, 40), title: String(title || 'Conversation').slice(0, 90), messages: (messages || []).slice(-60) });
  res.json({ ok: true });
}));
app.delete('/api/chats/:id', requireUser, wrap(async (req, res) => { await db.deleteChat(req.user.sub, req.params.id); res.json({ ok: true }); }));

// ---------------- live links (Google Search grounding + reachability check) ----------------
async function liveLinks(prompt, max = 8) {
  let r;
  try { r = await ai.generate({ contents: [{ role: 'user', parts: [{ text: prompt }] }], search: true, temperature: 0.3, timeout: 25000 }); }
  catch (e) {
    // Grounding unavailable on this key: fall back to the model's own knowledge (still link-checked).
    r = await ai.generate({ contents: [{ role: 'user', parts: [{ text: prompt }] }], temperature: 0.3, timeout: 20000 });
    r.searched = false;
  }
  const parsed = links.parseLines(r.text);
  const [items, sources] = await Promise.all([links.verifyItems(parsed, max), links.resolveSources(r.sources || [], 6)]);
  return { items, sources, searched: r.searched !== false && (r.sources || []).length > 0 };
}

const LINK_RE = /\b(links?|courses?|hackathons?|competitions?|contests?|olympiads?|internships?|jobs?|openings?|vacanc|scholarships?|fellowships?|exams?|apply|registration|opportunit|resources?|websites?|where (can|do|should)|certifications?|bootcamps?|events?|workshops?|programs?|programmes?|colleges?|universit|latest|current|news|today|this (week|month|year)|20\d\d)/i;

// ---------------- AI mentor chat: streams in ~1-2 s; live links arrive right after ----------------
app.post('/api/chat', requireAny, async (req, res) => {
  const { messages = [], profile = {} } = req.body || {};
  let contents = messages.slice(-16).filter(m => m && typeof m.text === 'string' && m.text.trim())
    .map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text.slice(0, 6000) }] }));
  while (contents.length && contents[0].role !== 'user') contents.shift();
  if (!contents.length || contents.at(-1).role !== 'user') return res.status(400).json({ error: 'Type a message first.' });
  const question = contents.at(-1).parts[0].text;
  const p = clip(profile);

  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  const send = (o) => { if (!res.writableEnded) res.write(`data: ${JSON.stringify(o)}\n\n`); };
  const ctrl = new AbortController();
  res.on('close', () => ctrl.abort());

  const wantLinks = LINK_RE.test(question) || messages.filter(m => m.role === 'user').length === 1;
  const linksP = wantLinks ? liveLinks(linksPrompt(question, p), 6).catch(e => { console.error('[links]', e.message); return null; }) : null;
  if (wantLinks) send({ type: 'links-pending' });

  let text = '';
  try {
    const t0 = Date.now();
    const out = await ai.stream({ system: mentorSystem(p), contents, temperature: 0.6, firstChunkMs: 8000 }, (t) => { text += t; send({ type: 'text', text: t }); }, ctrl.signal);
    send({ type: 'text-done', model: out.model, ms: Date.now() - t0 });
    const fixes = await links.fixMarkdownLinks(text);
    if (fixes.length) send({ type: 'fix', fixes });
  } catch (e) {
    console.error('[chat]', e.message);
    send({ type: 'error', error: friendly(e) });
  }
  if (linksP) {
    const l = await linksP;
    send({ type: 'links', links: l?.items?.length ? l.items : (l?.sources || []), searched: !!l?.searched });
  }
  send({ type: 'done' });
  res.end();
});

// ---------------- structured AI features ----------------
// Plans are capped at 1 year (52 weeks) and a sensible weekly time.
function limits(i) {
  if (i.weeks != null) i.weeks = Math.max(1, Math.min(52, Math.round(+i.weeks || 12)));
  if (i.hours != null) i.hours = Math.max(1, Math.min(60, Math.round(+i.hours || 10)));
  return i;
}
app.post('/api/task/:name', requireAny, async (req, res) => {
  const task = TASKS[req.params.name];
  if (!task) return res.status(404).json({ error: 'Unknown feature.' });
  try {
    const data = await ai.generateJSON({
      contents: [{ role: 'user', parts: [{ text: task.prompt(clip(req.body?.profile || {}), limits(clip(req.body?.input || {}))) }] }],
      schema: task.schema, temperature: task.temperature, timeout: 30000,
    });
    res.json({ data });
  } catch (e) {
    console.error(`[task:${req.params.name}]`, e.message);
    res.status(502).json({ error: friendly(e) });
  }
});

// Live overview of ANY career
app.post('/api/career-info', requireAny, async (req, res) => {
  const career = String(req.body?.career || '').slice(0, 80).trim();
  if (!career) return res.status(400).json({ error: 'Type a career first.' });
  const p = clip(req.body?.profile || {});
  try {
    let r, searched = true;
    try { r = await ai.generate({ contents: [{ role: 'user', parts: [{ text: careerInfoPrompt(career, p) }] }], search: true, temperature: 0.4, timeout: 30000 }); }
    catch { searched = false; r = await ai.generate({ contents: [{ role: 'user', parts: [{ text: careerInfoPrompt(career, p) }] }], temperature: 0.4, timeout: 25000 }); }
    const [fixes, sources] = await Promise.all([links.fixMarkdownLinks(r.text), links.resolveSources(r.sources || [], 8)]);
    res.json({ career, text: links.applyFixes(r.text, fixes), sources, searched: searched && (r.sources || []).length > 0, at: Date.now() });
  } catch (e) {
    console.error('[career-info]', e.message);
    res.status(502).json({ error: friendly(e) });
  }
});

// Live opportunities: competitions, hackathons, courses, internships, jobs, scholarships, events
app.post('/api/opportunities', requireAny, async (req, res) => {
  const kind = String(req.body?.kind || 'courses');
  const career = String(req.body?.career || 'students').slice(0, 80);
  try {
    const out = await liveLinks(opportunitiesPrompt(kind, career, clip(req.body?.profile || {})), 10);
    res.json({ ...out, kind, career, at: Date.now() });
  } catch (e) {
    console.error('[opportunities]', e.message);
    res.status(502).json({ error: friendly(e) });
  }
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

const storage = await initDb();
app.listen(PORT, async () => {
  console.log(`\n  Skillora is running at  http://localhost:${PORT}\n`);
  console.log(`  Accounts saved in : ${storage}`);
  if (mailConfigured()) {
    const m = await verifyMail();
    console.log(`  Reset-code emails : ${m.ok ? `sent from ${process.env.GMAIL_USER} ✓` : `NOT WORKING ✗  ${m.message}`}`);
  } else console.log('  Reset-code emails : Gmail not set up, so codes are printed here in this window');
  process.stdout.write('  Gemini AI         : testing your key… ');
  aiStatus = await ai.selfTest();
  console.log(aiStatus.ok ? `working ✓  (model ${aiStatus.model}, replied in ${aiStatus.ms} ms)` : `NOT WORKING ✗\n                      ${aiStatus.message}`);
  console.log('');
});
