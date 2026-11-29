// Prompts and JSON schemas for every AI feature. Works for careers in ANY field.

const STR = { type: 'STRING' };
const INT = { type: 'INTEGER' };
const arr = items => ({ type: 'ARRAY', items });
const obj = (properties, required = Object.keys(properties)) => ({ type: 'OBJECT', properties, required });

export function clip(v, depth = 0) {
  if (depth > 4) return undefined;
  if (typeof v === 'string') return v.slice(0, 500);
  if (typeof v === 'number' || typeof v === 'boolean') return v;
  if (Array.isArray(v)) return v.slice(0, 40).map(x => clip(x, depth + 1));
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v).slice(0, 40)) o[k.slice(0, 60)] = clip(x, depth + 1);
    return o;
  }
  return undefined;
}

export function profileText(p = {}) {
  const skills = (p.skills || []).map(s => `${s.name} (${s.level})`).join(', ') || 'none listed yet';
  const scores = Object.entries(p.skillScores || {}).map(([k, v]) => `${k}: ${v}/100`).join(', ');
  return [
    `Name: ${p.name || 'Student'}`,
    `Education: ${[p.education, p.stream, p.year].filter(Boolean).join(', ') || 'not given'}`,
    `Interests: ${(p.interests || []).join(', ') || 'not specified'}`,
    `Skills: ${skills}`,
    scores && `Measured skill scores: ${scores}`,
    `Career goal: ${p.goal || 'Not sure yet'}`,
    `Time available: ${p.hours || 8} hours per week; timeline: ${p.weeks || 12} weeks`,
    `Learns best by: ${p.style || 'a mix'}`,
    `Location: ${p.location || 'India'}`,
    p.completedTasks?.length && `Recently completed: ${p.completedTasks.slice(-12).join('; ')}`,
    p.notes && `Student's note: ${p.notes}`,
  ].filter(Boolean).join('\n');
}

export const today = () => new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

const BASE = `You are Skillora, a friendly and expert AI career mentor for students and fresh graduates (mostly in India, but you know careers worldwide).
You cover careers in EVERY field: technology, engineering, medicine and healthcare, law, business and finance, design and arts, media, science and research, education, government and civil services, defence, aviation, hospitality, sports, agriculture, social work, skilled trades and more.
Write clear, warm, professional English. Be specific and practical. Never invent statistics, deadlines, companies or URLs.`;

export function mentorSystem(profile) {
  return `${BASE}
Today is ${today()}.

STUDENT PROFILE
${profileText(profile)}

HOW TO ANSWER
- Answer the actual question first, in plain words. Then give 2-4 specific next steps.
- Personalise using the profile (field, year, skills, goal, location).
- Keep it tight: usually 120-250 words. Use short paragraphs, bullet lists, and a table only for comparisons.
- Indian context by default: exams (JEE, NEET, CLAT, CAT, UPSC, GATE, NID, NIFT...), INR salaries in LPA marked as indicative.
- LINKS: Skillora attaches live, verified links (courses, competitions, hackathons, internships, scholarships) below your answer automatically. Do not write URLs yourself, except official homepages you are certain of (e.g. https://www.coursera.org, https://swayam.gov.in, https://unstop.com, https://nptel.ac.in, https://www.kaggle.com). Mention resources by name.
- VISUALS when they genuinely help (max one per answer):
  * Chart: a fenced code block with language "chart" containing only JSON: {"type":"bar"|"line"|"radar"|"doughnut","title":"...","labels":[...],"datasets":[{"label":"...","data":[numbers]}]}
  * Diagram: a fenced code block with language "mermaid" using "flowchart LR" with short labels and no brackets or quotes inside labels.
- End with one line: **Next step:** followed by one concrete action.`;
}

export function linksPrompt(question, p) {
  return `Today is ${today()}. A student (${[p.education, p.stream, p.year].filter(Boolean).join(', ') || 'student'}, location ${p.location || 'India'}, goal: ${p.goal || 'exploring'}) asked:
"${question}"

Use Google Search to find up to 8 real, currently relevant web pages that help them act on this: official course pages, competitions, hackathons, internships, scholarships, exam sites, job listings or authoritative guides. Prefer official and well-known sites. Only include things that are open now or always available; skip expired events.
Output ONLY lines in this exact format, nothing else:
Title | https://full-url | Organiser | Deadline or date (or "Ongoing") | One short reason it helps`;
}

export function careerInfoPrompt(career, p) {
  return `${BASE}
Today is ${today()}. Use Google Search for current facts.

The student (${profileText(p).split('\n').slice(1, 3).join('; ')}) wants a live overview of the career: "${career}".

Write a concise, well-structured overview in markdown with these sections (keep each short):
## What they do
## Demand right now
(India and global, with a current trend, and mention the source)
## How to get there
(education paths, key entrance exams or certifications, typical timeline, as numbered steps)
## Skills you'll need
(a bullet list of 6-8 skills)
## Pay (indicative)
(entry, mid and senior ranges in INR LPA for India, and say where the figures come from)
## Best free and paid courses
(4-6 named courses or programmes with their platforms)
## Competitions, events and opportunities
(3-5 currently relevant ones)
Use markdown links only for pages you found in search results. Keep the whole answer under 450 words.`;
}

export function opportunitiesPrompt(kind, career, p) {
  const kinds = {
    competitions: 'competitions, olympiads, contests, case competitions and challenges',
    hackathons: 'hackathons, ideathons and innovation challenges',
    courses: 'free or affordable courses, certifications and online programmes (NPTEL, SWAYAM, Coursera, edX, Google, Microsoft, official bodies)',
    internships: 'internships and trainee programmes',
    jobs: 'entry-level and fresher jobs or graduate programmes',
    scholarships: 'scholarships, fellowships and grants',
    events: 'workshops, webinars, conferences, summer schools and bootcamps',
  };
  return `Today is ${today()}. Use Google Search now.
Find 8 currently open or upcoming ${kinds[kind] || kinds.courses} relevant to a career as a "${career}", suitable for a student (${[p.education, p.stream, p.year].filter(Boolean).join(', ') || 'student'}) based in ${p.location || 'India'} (online options are welcome).
Skip anything whose deadline has passed. Prefer official pages (organiser's own site, Unstop, Devfolio, Internshala, LinkedIn, NPTEL, SWAYAM, Coursera, government portals).
Output ONLY lines in this exact format, nothing else:
Title | https://full-url | Organiser | Deadline or date (or "Ongoing") | One short reason it fits this student`;
}

export const TASKS = {
  careers: {
    temperature: 0.6,
    prompt: (p) => `${BASE}

STUDENT PROFILE
${profileText(p)}

Recommend the 4 careers that best fit this student, from ANY field (not only technology), ranked by fit. If they gave a goal, include it and judge it honestly.
For each: a fit score 0-100, why it fits THIS student (2 sentences, mention their actual interests or skills), what the day-to-day work is (1 sentence), demand outlook in India ("High", "Growing" or "Steady") with a short reason, an indicative entry salary in INR LPA, 6 core skills, which of those they already have (exact names), the usual education path or entrance exam (1 sentence), and one first step for this week.
Also a 2-sentence summary addressed to the student.`,
    schema: obj({
      summary: STR,
      paths: arr(obj({ role: STR, field: STR, match: INT, why: STR, dayToDay: STR, demand: STR, demandReason: STR, salaryIndia: STR, coreSkills: arr(STR), haveSkills: arr(STR), path: STR, firstStep: STR })),
    }),
  },

  quiz: {
    temperature: 0.8,
    prompt: (p, i) => `${BASE}

STUDENT PROFILE
${profileText(p)}

Write a ${i.count || 8}-question multiple-choice skill check for someone preparing to become a "${i.role}".
One question per core skill of that career (${i.count || 8} different skills, short skill names). Start near the student's level and get harder. Test understanding and application, not trivia.
Each question has exactly 4 options, one correct (answerIndex 0-3, vary the position) and a 1-2 sentence explanation.
Avoid these earlier questions: ${(i.avoid || []).slice(-16).join(' | ') || 'none'}.`,
    schema: obj({ questions: arr(obj({ skill: STR, difficulty: STR, question: STR, options: arr(STR), answerIndex: INT, explanation: STR })) }),
  },

  gap: {
    temperature: 0.5,
    prompt: (p, i) => `${BASE}

STUDENT PROFILE
${profileText(p)}

Target career: ${i.role}
Recent skill check results: ${JSON.stringify(i.assessments || []).slice(0, 1200)}

Do a skill gap analysis against what an entry-level ${i.role} needs today.
- readiness 0-100 (realistic; early students are often 15-35)
- strengths: 2-4 areas they already have
- gaps: the 6-8 most important skills for the career, each with current level 0-100 (use measured scores if present; otherwise Beginner=30, Intermediate=55, Advanced=80, missing=0), required level 0-100, priority (High/Medium/Low) and one sentence on why it matters
- identifiedGap: one sentence naming the biggest gap
- summary: 2 sentences to the student
- nextStep: one concrete action`,
    schema: obj({ readiness: INT, summary: STR, strengths: arr(STR), gaps: arr(obj({ skill: STR, current: INT, required: INT, priority: STR, why: STR })), identifiedGap: STR, nextStep: STR }),
  },

  roadmap: {
    temperature: 0.6,
    prompt: (p, i) => `${BASE}

STUDENT PROFILE
${profileText(p)}

Create a personalised learning roadmap.
Target career: ${i.role}
Hours per week: ${i.hours}. Total weeks: ${i.weeks}.
Biggest gaps first: ${(i.gaps || []).join(', ') || 'work them out from the profile'}
Already completed (build on these, do not repeat): ${(i.completed || []).slice(-25).join('; ') || 'none'}
${i.adapt ? 'This is an update after progress: skip what they already know and spend more time on weak skills.' : ''}

Split the ${i.weeks} weeks into 4-5 phases (e.g. "1-3"), covering week 1 to ${i.weeks} with no gaps. Each phase: a focus, a one-line goal, 3-4 tasks and a milestone (proof of progress).
Each task: a title starting with a verb, type ("learn", "practice" or "build"), hours (fit ${i.hours} h/week), a named free resource (course, book, channel or official site), a short web search query to find it, and format ("video" or "text").
The last phase should produce something they can show (project, portfolio piece, certificate, competition entry, internship application), appropriate to the field.
Also: a title like "12-week route to ${i.role}" and a 2-sentence summary.`,
    schema: obj({ title: STR, summary: STR, phases: arr(obj({ weeks: STR, focus: STR, goal: STR, milestone: STR, tasks: arr(obj({ title: STR, type: STR, hours: INT, resource: STR, query: STR, format: STR })) })) }),
  },

  projects: {
    temperature: 0.85,
    prompt: (p, i) => `${BASE}

STUDENT PROFILE
${profileText(p)}

Suggest 6 practical projects or portfolio pieces for someone becoming a "${i.role}", matched to the field (e.g. code projects for tech, case studies for business, a design portfolio piece, a research mini-study, a moot court brief for law, a content series for media).
2 Beginner, 2 Intermediate, 2 Advanced. Make them specific and original, ideally solving a real problem in India.
For each: title, level, a one-sentence pitch, 3-5 skills used, 3 key steps or features, estimated hours, how to show it to recruiters, and a 3-5 word web search query to find examples.
Avoid repeating: ${(i.avoid || []).join(' | ') || 'none'}.`,
    schema: obj({ projects: arr(obj({ title: STR, level: STR, pitch: STR, skills: arr(STR), steps: arr(STR), hours: INT, showcase: STR, query: STR })) }),
  },

  interviewQ: {
    temperature: 0.9,
    prompt: (p, i) => `${BASE}

STUDENT PROFILE
${profileText(p)}

You are interviewing this student for an entry-level / intern "${i.role}" position.
Ask ONE ${i.kind} question at ${i.difficulty} difficulty, realistic and answerable in 3-6 sentences.
Do not repeat: ${(i.previous || []).slice(-10).join(' | ') || 'none'}.
Return the question, the skill it tests and 2 short hints that don't give the answer away.`,
    schema: obj({ question: STR, skill: STR, hints: arr(STR) }),
  },

  interviewEval: {
    temperature: 0.4,
    prompt: (p, i) => `${BASE}

You are a fair interviewer for an entry-level "${i.role}" role. Evaluate this answer.
Question: ${i.question}
Answer: """${String(i.answer || '').slice(0, 3000)}"""
Score 0-10 for an entry-level candidate (empty or off-topic answers score low; say so kindly). Give a one-sentence verdict, 1-3 specific strengths, 2-3 specific improvements, and a short model answer in markdown.`,
    schema: obj({ score: INT, verdict: STR, strengths: arr(STR), improve: arr(STR), modelAnswer: STR }),
  },

  insight: {
    temperature: 0.7,
    prompt: (p, i) => `${BASE}

STUDENT PROFILE
${profileText(p)}

Progress data: ${JSON.stringify(i.stats || {}).slice(0, 2000)}
Write a short weekly check-in: a one-sentence headline, 2-3 specific wins (if little activity, acknowledge getting started), 2-3 focus areas for next week tied to their goal, and one honest, encouraging nudge.`,
    schema: obj({ headline: STR, wins: arr(STR), focus: arr(STR), nudge: STR }),
  },
};
