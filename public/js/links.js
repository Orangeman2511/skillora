// Always-working shortcuts to real platforms, pre-filled with the student's career and location.
import { isTech } from './careers.js';
import { favicon, PALETTE } from './render.js';
import { esc } from './ui.js';

const enc = encodeURIComponent;
export const google = (q) => `https://www.google.com/search?q=${enc(q)}`;
export const youtube = (q) => `https://www.youtube.com/results?search_query=${enc(q)}`;
export const resourceUrl = (t) => (/video/i.test(t.format || '') ? youtube : google)(t.query || t.resource || t.title);

export function boards(career = 'student', location = 'India', kind = 'all') {
  const y = new Date().getFullYear();
  const L = [
    { k: 'jobs', name: 'LinkedIn Jobs', desc: `${career} jobs in ${location}`, d: 'linkedin.com', url: `https://www.linkedin.com/jobs/search/?keywords=${enc(career)}&location=${enc(location)}` },
    { k: 'internships', name: 'LinkedIn internships', desc: `${career} internships`, d: 'linkedin.com', url: `https://www.linkedin.com/jobs/search/?keywords=${enc(career + ' intern')}&location=${enc(location)}` },
    { k: 'internships', name: 'Internshala', desc: 'Internships for Indian students', d: 'internshala.com', url: 'https://internshala.com/internships/' },
    { k: 'jobs', name: 'Naukri', desc: 'Fresher jobs across India', d: 'naukri.com', url: `https://www.naukri.com/${career.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-jobs` },
    { k: 'competitions', name: 'Unstop competitions', desc: 'Quizzes, case studies, contests', d: 'unstop.com', url: 'https://unstop.com/competitions' },
    { k: 'hackathons', name: 'Unstop hackathons', desc: 'Hackathons for students', d: 'unstop.com', url: 'https://unstop.com/hackathons' },
    { k: 'courses', name: 'SWAYAM', desc: 'Free government courses with certificates', d: 'swayam.gov.in', url: 'https://swayam.gov.in/' },
    { k: 'courses', name: 'NPTEL', desc: 'IIT/IISc courses, free to learn', d: 'nptel.ac.in', url: 'https://nptel.ac.in/courses' },
    { k: 'courses', name: 'Coursera', desc: `${career} courses`, d: 'coursera.org', url: `https://www.coursera.org/search?query=${enc(career)}` },
    { k: 'courses', name: 'edX', desc: 'University courses online', d: 'edx.org', url: `https://www.edx.org/search?q=${enc(career)}` },
    { k: 'courses', name: 'YouTube', desc: `Free ${career} lessons`, d: 'youtube.com', url: youtube(`${career} full course for beginners`) },
    { k: 'scholarships', name: 'National Scholarship Portal', desc: 'Government scholarships', d: 'scholarships.gov.in', url: 'https://scholarships.gov.in/' },
    { k: 'scholarships', name: 'Buddy4Study', desc: 'Scholarships for Indian students', d: 'buddy4study.com', url: 'https://www.buddy4study.com/scholarships' },
    { k: 'events', name: 'Events near you', desc: `${career} workshops and events`, d: 'google.com', url: google(`${career} workshops events ${location} ${y}`) },
    { k: 'competitions', name: 'More competitions', desc: `Search ${career} competitions ${y}`, d: 'google.com', url: google(`${career} competitions for students ${y}`) },
  ];
  if (isTech(career)) L.push(
    { k: 'hackathons', name: 'Devfolio', desc: 'Indian hackathons', d: 'devfolio.co', url: 'https://devfolio.co/hackathons' },
    { k: 'hackathons', name: 'MLH', desc: 'Major League Hacking events', d: 'mlh.io', url: 'https://mlh.io/' },
    { k: 'competitions', name: 'Kaggle', desc: 'Data and ML competitions', d: 'kaggle.com', url: 'https://www.kaggle.com/competitions' },
    { k: 'competitions', name: 'Codeforces', desc: 'Programming contests', d: 'codeforces.com', url: 'https://codeforces.com/contests' },
    { k: 'events', name: 'Google Summer of Code', desc: 'Paid open-source programme', d: 'summerofcode.withgoogle.com', url: 'https://summerofcode.withgoogle.com/' },
  );
  return kind === 'all' ? L : L.filter(b => b.k === kind);
}

export function boardCards(list) {
  return list.map(b => `<a class="board" href="${b.url}" target="_blank" rel="noopener"><img src="${favicon(b.d)}" alt="" loading="lazy"><div><b>${esc(b.name)}</b><span>${esc(b.desc)}</span></div></a>`).join('');
}

export function interviewResources(career) {
  const L = [
    { name: 'Interview questions', desc: `Common ${career} questions`, d: 'google.com', url: google(`${career} interview questions for freshers`) },
    { name: 'Glassdoor', desc: 'Real interview reports', d: 'glassdoor.co.in', url: google(`glassdoor ${career} interview questions India`) },
    { name: 'Mock interviews on YouTube', desc: 'Watch real practice interviews', d: 'youtube.com', url: youtube(`${career} mock interview`) },
    { name: 'Pramp', desc: 'Free peer mock interviews', d: 'pramp.com', url: 'https://www.pramp.com/' },
  ];
  if (isTech(career)) L.push({ name: 'LeetCode', desc: 'Coding interview practice', d: 'leetcode.com', url: 'https://leetcode.com/problemset/' });
  return L;
}

export const tint = (i) => PALETTE[i % 6];
