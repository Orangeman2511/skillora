// Shared state. Signed-in users are saved on the server; guests live in memory only.
export const S = { config: null, user: null, data: null, store: null, verify: null };

export function defaultData(user) {
  return {
    profile: { name: user?.name || '' },
    onboarded: false,
    goalRole: '',
    activeDays: [],
    activity: [],
    careers: null,
    careerInfo: {},
    assessments: [],
    skillScores: {},
    gap: null,
    gapHistory: [],
    roadmap: null,
    completedLog: [],
    projects: null,
    projectStatus: {},
    interviews: [],
    insight: null,
    oppCache: {},
  };
}

const clean = (o) => JSON.parse(JSON.stringify(o ?? null));
let timer = null, pending = {};
async function push(keepalive = false) {
  clearTimeout(timer); timer = null;
  if (!Object.keys(pending).length || !S.store) return;
  const p = pending; pending = {};
  try { await S.store.saveData(clean(p), keepalive); }
  catch (e) { console.error(e); import('./ui.js').then(m => m.toast('Could not save your progress. Check your connection.', 'error')); }
}
export function save(patch) {
  Object.assign(S.data, patch);
  Object.assign(pending, patch);
  clearTimeout(timer);
  timer = setTimeout(() => push(), 300);
}
/** Save anything still waiting right now (used before sign-out and when the tab closes). */
export const flush = (keepalive = false) => push(keepalive);
addEventListener('pagehide', () => push(true));
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(true); });

export const today = () => new Date().toISOString().slice(0, 10);

export function addActivity(type, text) {
  const d = S.data;
  const days = new Set(d.activeDays || []);
  days.add(today());
  save({ activity: [{ t: Date.now(), type, text }, ...(d.activity || [])].slice(0, 150), activeDays: [...days].slice(-365) });
}

export function goal() {
  const g = S.data.goalRole || S.data.profile.goal;
  return (g && g !== 'Not sure yet' ? g : '') || S.data.careers?.paths?.[0]?.role || '';
}

export function profilePayload() {
  const d = S.data;
  return { ...d.profile, goal: goal() || 'Not sure yet', skillScores: d.skillScores, completedTasks: (d.completedLog || []).map(x => x.title).slice(-15) };
}

export function roadmapPct() {
  const all = (S.data?.roadmap?.phases || []).flatMap(p => p.tasks || []);
  return all.length ? (all.filter(t => t.done).length / all.length) * 100 : 0;
}
