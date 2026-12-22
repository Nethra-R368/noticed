// Turns chat messages into a list of things to do, and follows later changes to them.
import { findDates, findTime, sameDay } from './dates.js';

const ACTIONS = [
  ['pay', /\b(pay|paid|fees?|payment|dues)\b/i],
  ['submit', /\b(submit\w*|submission|upload\w*|hand in|turn in)\b/i],
  ['register', /\b(regist\w*|fill\w*|forms?|enrol\w*|apply|sign ?up)\b/i],
  ['bring', /\b(bring|carry|wear)\b/i],
  ['attend', /\b(exams?|tests?|quiz\w*|viva|labs?|meeting|seminar|workshop|practicals?|presentation|review|interview|orientation|class(es)?)\b/i],
];
const DEADLINE = /\b(deadline|last date|due|closes?)\b/i;
const OBJECTS = {
  assignment: /\bassignments?\b/i, record: /\brecords?\b/i, quiz: /\bquiz(zes)?\b/i, exam: /\bexam(s|ination)?\b/i,
  test: /\btests?\b/i, fee: /\bfees?\b/i, report: /\breports?\b/i, review: /\breviews?\b/i, form: /\bforms?\b/i,
  registration: /\bregistration\b/i, class: /\bclass(es)?\b/i, lab: /\blabs?\b/i, viva: /\bviva\b/i,
  project: /\bprojects?\b/i, internship: /\binternships?\b/i,
};
const NO_CHANGE = /\b(no extension|not (be )?extended|won'?t be extended|no change|unchanged|remains? the same|as before)\b/gi;
const CHANGE = /\b(postpone\w*|extend\w*|prepone\w*|reschedul\w*|shifted|moved|changed?|cancel+ed|called off|correction|corrected|instead|no (class|lab|exam|test|quiz)|not happening)\b/i;
const CANCEL = /\b(cancel+ed|called off|no (class|lab|exam|test|quiz)|not happening)\b/i;
const QUESTION_START = /^(is|are|when|what|whats|what's|does|do|did|can|will|anyone|any1|which|where|how|shall|should)\b/i;
const OFFICIAL = /(\(cr\)|\bcr\b|\bdr\.?\s|\bprof\.?\s|\bsir\b|\bma'?am\b|\bhod\b|\bfaculty\b|\bstaff\b|\btpo\b|\boffice\b|\bclass rep)/i;
const STOP = new Set(('the a an and or to of for in on at by is are be will must should all guys pls please before after your you we our it this that ' +
  'with from dear students good morning same time am pm only not no hi hello ok if want who has have been can do does any each its ' +
  'jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october november december ' +
  'mon tue wed thu fri sat sun monday tuesday wednesday thursday friday saturday sunday today tomorrow tmrw tonight st nd rd th').split(' '));
const SUBJECT_SKIP = new Set(['ID', 'CR', 'IIT', 'TPO', 'OK', 'PM', 'AM', 'HOD', 'PDF', 'URL', 'IMP', 'PLS', 'ALL', 'NA']);

const words = (t) => (t.toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => !STOP.has(w) && (w.length > 1 || /\d/.test(w)));
const subjects = (t) => new Set((t.match(/\b[A-Z]{2,5}\b/g) || []).filter((w) => !SUBJECT_SKIP.has(w)));
const objectsOf = (t) => new Set(Object.keys(OBJECTS).filter((k) => OBJECTS[k].test(t)));
const actionOf = (t) => (ACTIONS.find(([, re]) => re.test(t)) || [DEADLINE.test(t) ? 'do' : null])[0];
const overlap = (a, b) => [...a].filter((x) => b.has(x)).length;
const jaccard = (a, b) => { const A = new Set(a), B = new Set(b); const n = overlap(A, B); return n / (A.size + B.size - n || 1); };
const sentences = (t) => t.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);

export function isQuestion(text) {
  const t = text.trim();
  return /\?\s*$/.test(t) || (QUESTION_START.test(t) && t.includes('?'));
}

export function audienceOf(text) {
  const a = {};
  const yr = /\b(1st|2nd|3rd|4th|first|second|third|fourth|final)\s*-?\s*(?:yr|yrs|year|years)\b/i.exec(text) || /\b(I|II|III|IV)\s+(?:yr|yrs|year|years)\b/.exec(text);
  if (yr) a.year = { '1st': 1, first: 1, I: 1, '2nd': 2, second: 2, II: 2, '3rd': 3, third: 3, III: 3, '4th': 4, fourth: 4, final: 4, IV: 4 }[yr[1].length > 2 && yr[1] !== 'III' ? yr[1].toLowerCase() : yr[1]];
  const sec = /\bsec(?:tion)?\s*-?\s*([A-F])\b/i.exec(text) || /\b(?:CSE|ECE|EEE|IT|MECH|CIVIL|AIDS|AIML)\s*-\s*([A-F])\b/.exec(text) || /\b(?:CSE|ECE|EEE|MECH|CIVIL|AIDS|AIML)\s+([A-F])\b/.exec(text);
  if (sec) a.section = sec[1].toUpperCase();
  const dept = /\b(CSE|ECE|EEE|MECH|CIVIL|AIDS|AIML)\b/.exec(text);
  if (dept) a.dept = dept[1];
  if (/\b(hostellers?|hostelites?|hostel students)\b/i.test(text)) a.stay = 'hostel';
  else if (/\bday ?scholars?\b/i.test(text)) a.stay = 'day';
  return a;
}

// 'yes', 'no', or 'unknown' for whether an item is meant for this student.
export function appliesTo(item, profile = {}) {
  const keys = Object.keys(item.audience || {});
  if (!keys.length) return 'yes';
  let unknown = false;
  for (const k of keys) {
    const mine = profile[k];
    if (mine === undefined || mine === '' || mine === null) { unknown = true; continue; }
    if (String(mine).toUpperCase() !== String(item.audience[k]).toUpperCase()) return 'no';
  }
  return unknown ? 'unknown' : 'yes';
}

function titleFrom(sentence, spans) {
  let t = sentence;
  for (const s of [...spans].sort((a, b) => b.index - a.index)) {
    const head = t.slice(0, s.index).replace(/\b(due on|is on|on|by|before|till|until|at|from|is)\s*$/i, '');
    t = head + ' ' + t.slice(s.index + s.raw.length);
  }
  t = t.replace(/https?:\/\/\S+/g, ' ');
  const lead = /^(good morning( all)?|dear (all|students)|guys|hi( all)?|hello( all)?|all|reminder( \w+ years?)?|only for \w+|imp(ortant)?|pls|please|note)\s*[:,.!-]*\s*/i;
  for (let k = 0; k < 4; k++) t = t.replace(lead, '');
  for (let k = 0; k < 3; k++) t = t.replace(/\b(on|by|before|at|till|until|from|due on|is on|in the|the)\s+(?=(on|by|before|at|in|till|,|\.|$))/gi, '');
  t = t.replace(/\b(on|by|before|at|till|until|is|due on|due)\s*([,.]|$)/gi, '$2');
  t = t.replace(/\s+([,.])/g, '$1').replace(/[,\s]+\./g, '.').replace(/\s{2,}/g, ' ').replace(/[\s,:-]+$/, '').trim();
  if (t.length > 90) t = t.slice(0, 87).replace(/\s+\S*$/, '') + '…';
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const pickDate = (dates, preferLast) => {
  const ok = dates.filter((d) => !d.neg);
  if (!ok.length) return null;
  if (preferLast) return ok[ok.length - 1];
  const rank = { explicit: 0, day: 1, relative: 2, weekday: 3 };
  return [...ok].sort((a, b) => rank[a.kind] - rank[b.kind] || a.index - b.index)[0];
};

function setDue(item, date, time, keepTime) {
  const due = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (time && !time.same) { due.setHours(time.h, time.m); item.hasTime = true; }
  else if (keepTime && item.hasTime && item.due) { due.setHours(item.due.getHours(), item.due.getMinutes()); }
  else item.hasTime = false;
  item.due = due;
}

export function extract(messages, { official = [] } = {}) {
  const items = [];
  const stats = { messages: 0, people: new Set(), questions: 0, changes: 0, cancelled: 0, ignoredChanges: 0, repeats: 0 };
  const officialNames = official.map((s) => s.trim().toLowerCase()).filter(Boolean);
  const isOfficial = (who) => OFFICIAL.test(who) || officialNames.some((n) => who.toLowerCase().includes(n));
  let nextId = 1;

  for (const msg of messages) {
    stats.messages++;
    stats.people.add(msg.sender);
    const text = msg.text;
    if (isQuestion(text)) {
      if (actionOf(text) || findDates(text, msg.at).length) stats.questions++;
      continue;
    }
    const kept = sentences(text).filter((s) => !/\b(unchanged|no change|remains? the same|as before)\b/i.test(s));
    const changeText = kept.join(' ').replace(NO_CHANGE, ' ');

    if (CHANGE.test(changeText)) {
      const done = applyChange(items, msg, changeText, stats);
      if (done || CANCEL.test(changeText)) continue;
    }

    const msgSubjects = subjects(text);
    const audience = audienceOf(text);
    let last = null;
    for (const s of sentences(text)) {
      const dates = findDates(s, msg.at);
      const time = findTime(s);
      const action = actionOf(s);
      const date = pickDate(dates);
      if (!date || !action) {
        if (!date && time && !time.same && last && !last.hasTime) setDue(last, last.due, time); // "Exam starts 9:30 am."
        continue;
      }
      const spans = [...dates, ...(time && time.raw ? [time] : [])];
      const item = {
        id: nextId++, action, title: titleFrom(s, spans), quote: text, by: msg.sender, at: msg.at,
        official: isOfficial(msg.sender), audience, objects: objectsOf(s), subjects: new Set([...msgSubjects, ...subjects(s)]),
        tokens: words(s).concat([...msgSubjects].map((x) => x.toLowerCase())), ambiguous: !!date.ambiguous, alt: date.alt || null,
        dateWords: date.raw, repeats: 1, sayers: [msg.sender], history: [], status: 'open',
      };
      setDue(item, date.date, time);
      const twin = items.find((x) => x.status === 'open' && x.action === item.action && sameDay(x.due, item.due) && jaccard(x.tokens, item.tokens) >= 0.6);
      if (twin) {
        twin.repeats++; stats.repeats++;
        if (!twin.sayers.includes(msg.sender)) twin.sayers.push(msg.sender);
        if (item.official) twin.official = true;
        last = twin;
        continue;
      }
      items.push(item);
      last = item;
    }
  }
  stats.people = stats.people.size;
  return { items, stats };
}

function applyChange(items, msg, text, stats) {
  const objs = objectsOf(text);
  const subs = subjects(text);
  const toks = words(text);
  const dates = findDates(text, msg.at);
  const negDates = dates.filter((d) => d.neg).map((d) => d.date);
  let best = null, bestScore = 0;
  for (const it of items) {
    if (it.status === 'cancelled' || it.at > msg.at) continue;
    if (objs.size ? !overlap(objs, it.objects) : !overlap(subs, it.subjects)) continue;
    let score = jaccard(toks, it.tokens) + (overlap(subs, it.subjects) ? 1 : 0) + 0.5 * overlap(objs, it.objects);
    if (negDates.some((d) => sameDay(d, it.due))) score += 2;
    score += it.at.getTime() / 1e15; // a newer item wins a tie
    if (score > bestScore) { best = it; bestScore = score; }
  }
  if (!best || bestScore < 0.5) { stats.ignoredChanges++; return false; }
  const from = best.due;
  const entry = { from, by: msg.sender, at: msg.at, quote: msg.text };
  if (CANCEL.test(text)) {
    best.status = 'cancelled';
    best.history.push({ ...entry, to: null, kind: 'cancelled' });
    stats.cancelled++;
    return true;
  }
  const d = pickDate(dates, true);
  if (!d) {
    best.status = 'moved';
    best.history.push({ ...entry, to: null, kind: 'moved, new date not given' });
    stats.changes++;
    return true;
  }
  const time = findTime(text);
  const before = best.due.getTime();
  setDue(best, d.date, time, true);
  if (best.due.getTime() === before) return true;
  best.ambiguous = !!d.ambiguous; best.alt = d.alt || null;
  best.history.push({ ...entry, to: best.due, kind: 'changed' });
  if (isOfficialish(msg.sender)) best.official = true;
  stats.changes++;
  return true;
}

const isOfficialish = (who) => OFFICIAL.test(who);
