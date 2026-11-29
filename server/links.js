// Makes sure every link Skillora shows actually opens.
// Each URL is requested (following redirects); dead links (404, 410, DNS errors) are dropped
// or swapped for a Google search, and Google's grounding redirect links are resolved to the real page.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const cache = new Map(); // url -> { ok, url, at }
const TTL = 1000 * 60 * 60 * 6;

// Sites that block bots but are definitely up: treat these statuses as "reachable".
const SOFT_OK = new Set([401, 403, 405, 406, 429, 451, 999]);

export async function check(url, timeout = 4000) {
  if (!/^https?:\/\//i.test(url)) return { ok: false, url };
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < TTL) return hit;
  let out = { ok: false, url, at: Date.now() };
  try {
    const res = await fetch(url, {
      method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(timeout),
      headers: { 'User-Agent': UA, Accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'Accept-Language': 'en-IN,en;q=0.9' },
    });
    res.body?.cancel().catch(() => {});
    const ok = res.status < 400 || SOFT_OK.has(res.status);
    out = { ok, url: ok ? (res.url || url) : url, status: res.status, at: Date.now() };
  } catch (e) {
    out = { ok: false, url, error: e.name, at: Date.now() };
  }
  cache.set(url, out);
  return out;
}

export const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
export const googleSearch = (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;

/** Parse lines like: Title | https://url | organiser | date | note */
export function parseLines(text) {
  const items = [];
  for (const raw of text.split('\n')) {
    const line = raw.replace(/^\s*[-*\d.)]+\s*/, '').replace(/\*\*/g, '').trim();
    if (!line.includes('|')) continue;
    const parts = line.split('|').map(s => s.trim());
    const urlIdx = parts.findIndex(p => /^https?:\/\//i.test(p.replace(/^<|>$/g, '')));
    if (urlIdx < 0) continue;
    const url = parts[urlIdx].replace(/^<|>$/g, '').replace(/[).,]+$/, '');
    const rest = parts.filter((_, i) => i !== urlIdx);
    items.push({ title: rest[0] || host(url), url, org: rest[1] || '', date: rest[2] || '', note: rest.slice(3).join(' · ') || '' });
  }
  return items;
}

/** Verify a list of {title,url,...}; resolve redirects; drop dead; dedupe by final URL. */
export async function verifyItems(items, max = 10) {
  const checked = await Promise.all(items.slice(0, max + 6).map(async it => ({ ...it, ...(await check(it.url)) })));
  const seen = new Set();
  return checked.filter(it => {
    if (!it.ok) return false;
    const key = it.url.replace(/[#?].*$/, '').replace(/\/$/, '');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, max).map(({ title, url, org, date, note }) => ({ title, url, org, date, note, domain: host(url) }));
}

/** Grounding sources come as redirect links titled with the domain; resolve to real pages. */
export async function resolveSources(sources, max = 8) {
  const items = sources.map(s => ({ title: s.title || host(s.url), url: s.url }));
  const out = await verifyItems(items, max);
  return out.map(s => ({ ...s, title: s.title && !s.title.includes('.') ? s.title : s.domain }));
}

/** Find markdown links in text; return replacements for any that are dead. */
export async function fixMarkdownLinks(text) {
  const links = [...text.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)].map(m => ({ label: m[1], url: m[2] }));
  const unique = [...new Map(links.map(l => [l.url, l])).values()].slice(0, 20);
  const results = await Promise.all(unique.map(async l => ({ ...l, r: await check(l.url) })));
  return results.filter(x => !x.r.ok).map(x => ({ from: x.url, to: googleSearch(x.label) }))
    .concat(results.filter(x => x.r.ok && x.r.url !== x.url && /vertexaisearch|google\.com\/url/.test(x.url)).map(x => ({ from: x.url, to: x.r.url })));
}

export function applyFixes(text, fixes) {
  let t = text;
  for (const f of fixes) t = t.split(`(${f.from})`).join(`(${f.to})`);
  return t;
}
