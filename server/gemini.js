// Google Gemini REST client, tuned for speed.
// - Thinking is switched to its minimum so answers start in about 1-2 seconds.
// - Tries several models and remembers the first one that works with your key.
// - Every call has a timeout, so a slow model never blocks the user.

const BASE = (process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta') + '/models';

export class AIError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

export const isConfigured = () => Boolean(process.env.GEMINI_API_KEY);

function candidates() {
  return [...new Set([
    process.env.GEMINI_MODEL,
    'gemini-flash-latest',
    'gemini-2.5-flash',
    'gemini-flash-lite-latest',
    'gemini-2.5-flash-lite',
  ].filter(Boolean))];
}

let preferred = null; // model that last worked
export const activeModel = () => preferred || candidates()[0];
function ordered() {
  const c = candidates();
  return preferred ? [preferred, ...c.filter(m => m !== preferred)] : c;
}

// Fastest thinking setting each model family accepts. If a model rejects it we retry without.
function thinkingFor(model) {
  if (/2\.5/.test(model)) return { thinkingBudget: 0 };
  return { thinkingLevel: 'minimal' };
}

function body({ system, contents, schema, search, temperature = 0.6, maxTokens }, thinking) {
  const b = { contents, generationConfig: { temperature } };
  if (maxTokens) b.generationConfig.maxOutputTokens = maxTokens;
  if (thinking) b.generationConfig.thinkingConfig = thinking;
  if (system) b.systemInstruction = { parts: [{ text: system }] };
  if (schema) { b.generationConfig.responseMimeType = 'application/json'; b.generationConfig.responseSchema = schema; }
  if (search) b.tools = [{ google_search: {} }];
  return b;
}

async function open(method, opts, { stream = false, timeout = 20000 } = {}) {
  if (!isConfigured()) throw new AIError('GEMINI_API_KEY is missing. Add it to the .env file and restart the server.', 500);
  let last;
  for (const model of ordered()) {
    const variants = [thinkingFor(model), null];
    for (const thinking of variants) {
      const url = `${BASE}/${model}:${method}${stream ? '?alt=sse' : ''}`;
      let res;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
          body: JSON.stringify(body(opts, thinking)),
          signal: AbortSignal.timeout(timeout),
        });
      } catch (e) {
        last = new AIError(e.name === 'TimeoutError' ? `Model ${model} timed out` : 'Could not reach Gemini: ' + e.message, 504);
        break; // try next model
      }
      if (res.ok) { preferred = model; return { res, model }; }
      const text = await res.text().catch(() => '');
      last = new AIError(`Gemini ${res.status} (${model}): ${text.slice(0, 300)}`, res.status);
      if ((res.status === 400 || res.status === 403) && /API key not valid|API_KEY_INVALID|PERMISSION_DENIED.*key/i.test(text)) {
        throw new AIError('Your Gemini API key was rejected. Check GEMINI_API_KEY in .env.', 401);
      }
      if (res.status === 400 && thinking) continue; // retry this model without the thinking setting
      break; // 404 unknown model, 429 quota, 5xx -> next model
    }
  }
  throw last;
}

function extract(payload) {
  const cand = payload?.candidates?.[0];
  const text = (cand?.content?.parts || []).filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('');
  const gm = cand?.groundingMetadata;
  const sources = (gm?.groundingChunks || []).map(c => c.web).filter(w => w?.uri).map(w => ({ title: w.title || '', url: w.uri }));
  return { text, sources, finish: cand?.finishReason };
}

export async function generate(opts) {
  const { res, model } = await open('generateContent', opts, { timeout: opts.timeout || 25000 });
  const out = extract(await res.json());
  if (!out.text) throw new AIError('The AI returned an empty answer. Try again.', 502);
  return { ...out, model };
}

export async function generateJSON(opts) {
  let err;
  for (let i = 0; i < 2; i++) {
    const r = await generate({ ...opts, search: false });
    try { return JSON.parse(r.text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')); }
    catch (e) { err = e; }
  }
  throw new AIError('The AI response could not be read. Try again.', 502);
}

/** Stream text. Gives up on a model that sends nothing for `firstChunkMs` and tries the next one. */
export async function stream(opts, onText, signal) {
  const tried = new Set();
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    let res, model;
    try {
      ({ res, model } = await open('streamGenerateContent', opts, { stream: true, timeout: 10000 }));
    } catch (e) { throw e; }
    if (tried.has(model)) break;
    tried.add(model);
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '', got = false, sources = [];
    const firstTimer = setTimeout(() => { if (!got) reader.cancel('slow').catch(() => {}); }, opts.firstChunkMs || 9000);
    try {
      while (true) {
        if (signal?.aborted) { reader.cancel().catch(() => {}); break; }
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
          if (!line.startsWith('data:')) continue;
          try {
            const out = extract(JSON.parse(line.slice(5)));
            if (out.text) { got = true; onText(out.text); }
            if (out.sources.length) sources = sources.concat(out.sources);
          } catch { /* partial */ }
        }
      }
    } finally { clearTimeout(firstTimer); }
    if (got || signal?.aborted) return { model, sources };
    lastErr = new AIError(`Model ${model} was too slow`, 504);
    preferred = null; // let the next attempt start from another model
    const next = ordered().find(m => !tried.has(m));
    if (!next) break;
    preferred = next;
  }
  throw lastErr || new AIError('No answer from the AI. Try again.', 502);
}

/** Startup self-test so problems show up in the terminal, not as a silent chat. */
export async function selfTest() {
  if (!isConfigured()) return { ok: false, message: 'GEMINI_API_KEY is missing in .env' };
  const t = Date.now();
  try {
    const r = await generate({ contents: [{ role: 'user', parts: [{ text: 'Reply with the single word: ready' }] }], timeout: 15000, maxTokens: 20 });
    return { ok: true, model: r.model, ms: Date.now() - t };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}
