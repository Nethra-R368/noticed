// Turns chat messages into a list of things to do, and follows later changes to them.
// Messages are read in order, the way the group saw them. Every message also gets a "mark"
// (task, change, question, repeat or chat), which the chat map is drawn from.
import { sameDay, at0, addDays, dayKey, DAY_MS, findDates } from './dates.js';
import { EVENTS, OFFICIAL, DEADLINE, BY, isDayOff, ONLY_CLASSES, USUAL_CODES, toEnglish, codesIn, wordsOf, modifiersOf, objectsOf, strangers, PARTS } from './words.js';
import { withoutDates } from './names.js';
import { sentences, clauses, readClause, isQuestion, audienceOf, moneyIn, placeIn, defaultAction } from './read.js';

export { isQuestion, audienceOf, appliesTo } from './read.js';

const MINUTE = 60000, HOUR = 60 * MINUTE;
const overlap = (a, b) => [...a].filter((x) => b.has(x)).length;
const jaccard = (a, b) => { const A = new Set(a), B = new Set(b), n = overlap(A, B); return n / (A.size + B.size - n || 1); };

// Skips "ok", stickers and gossip quickly: no digit, no day word and no class word means nothing to read.
const WORTH = /\d|[\u0900-\u097f\u0b80-\u0bff]|\b(?:to?da?y|tdy|tonight|tom\w*|tmr\w*|tml|2mo\w*|mon|tue|wed|thu|fri|sat|sun|\w+day|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\w+ber|\w+ary|march|april|june|july|august|week|month|midnight|noon|eod|deadline|last date|due|cancel\w*|postpon\w*|extend\w*|extension|shift\w*|preponed?|resched\w*|changed?|no class|assignments?|homework|records?|fees?|forms?|regist\w*|quiz|exams?|tests?|viva|reviews?|presentation|seminar|workshop|reports?|projects?|abstract|submi\w*|labs?|class(?:es)?|holiday|leave|venue|naal\w*|nala\w*|nali\w*|inn?[ai]\w*|kulla|parso|aaj|kal|tak)\b/i;

// Two items of these kinds, for the same subject, are normally the same thing said twice.
const ONE_OF_A_KIND = new Set(['exam', 'test', 'quiz', 'viva', 'review', 'record', 'fee', 'registration', 'report', 'project', 'abstract', 'form', 'certificate']);
const FAMILY = { registration: 'form', form: 'form', exam: 'exam', test: 'exam', quiz: 'exam', viva: 'exam' };
const family = (h) => FAMILY[h] || h;

// The same message gives the same id every time, so a calendar entry can be updated later.
// The sender is left out: the same person has a different name on every phone.
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

function sameNumbers(a, b) { // -1 when "Week 4" meets "Week 5", otherwise how many numbers agree
  let n = 0;
  for (const k of Object.keys(a)) if (k in b) { if (a[k] !== b[k]) return -1; n++; }
  // "Assignment 1" and "Week 1 assignment": weekly work is numbered by the week
  if (!n) for (const [x, y] of [[a, b], [b, a]]) if ('week' in x && 'assignment' in y) return x.week === y.assignment ? 1 : -1;
  return n;
}
const offOn = (off, day) => sameDay(off.due, day) || (!!off.end && at0(day) >= off.due && at0(day) <= off.end);
const counted = (labels) => ['assignment', 'week', 'unit', 'module', 'lab', 'quiz', 'experiment', 'test', 'cat', 'review', 'phase'].some((k) => k in labels);
const sameKind = (a, b) => a.size === b.size && overlap(a, b) === a.size;
// "Online test" and "online programming test" can be one thing; "lab exam" and "theory exam" cannot.
const kindClash = (a, b, numbers) => (numbers > 0 ? !sameKind(a, b) : a.size > 0 && b.size > 0 && overlap(a, b) < Math.min(a.size, b.size));
const subjectClash = (a, b) => a.size > 0 && b.size > 0 && !overlap(a, b);
const audienceClash = (a, b) => Object.keys(a).some((k) => k in b && ![].concat(a[k]).some((x) => [].concat(b[k]).includes(x)));

// A message stamped 21 March that says "today 22-03-2017" was sent around midnight: its "today" is the 22nd.
function sentOn(text, at) {
  const m = /\btoday\b[\s,(:-]*(?=\d)/i.exec(text), d = m && findDates(text.slice(m.index + m[0].length, m.index + m[0].length + 24), at)[0];
  return d && d.index === 0 && d.kind === 'explicit' && Math.abs(at0(d.date) - at0(at)) === 24 * HOUR ? new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate(), at.getHours(), at.getMinutes()) : at;
}

// "Exam fee" and "hostel fee" are different; "exam fee" and "the fee" can be the same.
function namesClash(a, headA, b, headB) {
  const A = modifiersOf(a, headA), B = modifiersOf(b, headB);
  return A.size > 0 && B.size > 0 && !overlap(A, B);
}

function dueOf(day, time, old) {
  const due = at0(day);
  if (time) due.setHours(time.h, time.m);
  else if (old) due.setHours(old.getHours(), old.getMinutes());
  return due;
}

// Fills in what a sentence leaves out: "The due date is 5 Feb" after "Assignment 2 is posted".
function withContext(r, ctx) {
  const t = { ...r, borrowed: false };
  if (!ctx || (r.verb === 'bring' && r.fullName)) return t;
  if (r.order && wordsOf(r.name).filter((w) => !/^(?:them|that|these|those|same|everything)$/.test(w)).length > 1) return t; // "Return library books by Friday"
  // A longer sentence with its own topic is not about the last thing mentioned.
  if (!r.head && !r.verb && !r.deadline && !r.change && !r.cancel && (wordsOf(r.name).length > 5 || /\b(?:start|end|begin)s?\b|\b(?:will|can|may|no|not)\b(?=.*\w{4})/i.test(r.name))) return t;
  const same = r.head && ctx.head && (r.head === ctx.head || ctx.objects.has(r.head));
  if (!r.head) {
    Object.assign(t, { head: ctx.head, objects: ctx.objects, borrowed: true });
    if (r.verb === 'register' && PARTS[ctx.head]?.includes('registration')) Object.assign(t, { name: `${ctx.name} registration`, head: 'registration', objects: new Set([...ctx.objects, 'registration']), fullName: true });
    else if (r.bare || !r.name || r.name.split(' ').length > 4 || /\b(?:date|deadline|time|day|exam timetable)\b/i.test(r.name)) t.name = ctx.name;
    // A timetable line such as "28 Dec - DBMS" under "Internal exam schedule"
    else if (EVENTS.includes(ctx.head)) t.name = `${r.name} ${ctx.noun || ctx.head}`;
    t.name = t.name.replace(/\s+(?:time ?table|schedule|dates?|details|list|portions?|syllabus)$/i, '');
    if (!Object.keys(r.labels).length) t.labels = ctx.labels;
    if (!r.subjects.size) t.subjects = ctx.subjects;
    if (!r.kind.size) t.kind = ctx.kind;
    t.event = r.event || (EVENTS.includes(t.head) && !r.deadline && !r.verb);
  } else if (!r.fullName || (same && !Object.keys(r.labels).length && /\bquestions?\b/i.test(r.text))) {
    // "The seventh week's videos are up ... submit the assignment by the 5th" is the Week 7 assignment
    const inherit = !Object.keys(r.labels).length && Object.keys(ctx.labels).length > 0 && (same || !ctx.far);
    if (inherit) t.labels = ctx.labels;
    // "CN mini project ... abstract by Friday ... demo on 8 Jan": parts of the project just mentioned
    const base = ctx.fullName && !r.subjects.size && !Object.keys(r.labels).length ? wholeOf(ctx, r.head) : null;
    if (base) Object.assign(t, { name: `${base} ${r.name.toLowerCase()}`, fullName: true, objects: new Set([...r.objects, ...objectsOf(base)]) });
    else if (same && ctx.fullName && ctx.head === r.head) Object.assign(t, { name: ctx.name, kind: ctx.kind });
    else if (inherit) t.name = numbered(t.labels, r.name.split(' ')[0].toLowerCase());
    else if (!same && !r.subjects.size && !ctx.subjects.size && ctx.fullName && ctx.name.split(' ').length <= 4) t.name = `${ctx.name} ${r.name.toLowerCase()}`;
    if (!r.subjects.size) t.subjects = ctx.subjects;
  } else if (same && !ctx.far && !r.subjects.size && !Object.keys(r.labels).length && Object.keys(ctx.labels).length && /^(?:small|short|new|above|following|said|this|first|next)\b/i.test(r.name)) {
    Object.assign(t, { labels: ctx.labels, subjects: ctx.subjects, name: numbered(ctx.labels, r.name.split(' ').pop().toLowerCase()) }); // "Week 9 is up ... there is a small assignment"
  } else if (!r.subjects.size && !ctx.far) t.subjects = ctx.subjects; // "exam fee" after a DBMS notice is not a DBMS fee
  return t;
}

// The bigger thing a part belongs to: "CN mini project report" then "demo" gives "CN mini project".
function wholeOf(ctx, part) {
  if (PARTS[ctx.head]?.includes(part)) return ctx.name.replace(/\s+\d+$/, '');
  const whole = Object.keys(PARTS).find((k) => PARTS[k].includes(part) && PARTS[k].includes(ctx.head));
  const words = ctx.name.split(' ');
  return whole && words.length > 2 && objectsOf(words.slice(0, -1).join(' ')).has(whole) ? words.slice(0, -1).join(' ') : null;
}

// "Week 5" + "assignment" = "Week 5 assignment", but "Assignment 5" already says what it is
const numbered = (labels, noun) => { const w = labelWords(labels); return w.toLowerCase().includes(noun.toLowerCase().replace(/s$/, '')) ? w : `${w} ${noun}`; };
const labelWords = (labels) => Object.entries(labels).filter(([k]) => !(k === 'assignment' && labels.week === labels.assignment)).map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1)} ${v}`).join(' ');

function polish(name, subjects, labels = {}) {
  let n = name;
  if (labels.week === labels.assignment) n = n.replace(/\bweek\s*-?\s*(\d+)\s+assignments?\s*-?\s*\d+/i, 'Week $1 assignment'); // "Week 9 Assignment 9"
  n = n.replace(/^(?:one|a|an)\s+(?=\w)/i, '');
  // "Assignment for Week 5" was named by its noun alone: put the number back
  if (Object.keys(labels).length && !/\d/.test(n) && !/\b(?:first|second|third|fourth|forth|fifth|sixth|seventh|eighth|ninth|tenth|final)\b/i.test(n)) n = numbered(labels, `${n[0].toLowerCase()}${n.slice(1)}`);
  for (const s of subjects) n = n.replace(new RegExp(`\\b${s}\\b`, 'gi'), (w) => (s.length > 6 || /^(MATHS|HINDI|TAMIL|FRENCH|JAVA|PYTHON)$/.test(s) ? w : s));
  if (subjects.size === 1) {
    const [s] = subjects;
    if (!new RegExp(`\\b${s}`, 'i').test(n)) n = `${s.length > 6 || /^(MATHS|HINDI|TAMIL|FRENCH|JAVA|PYTHON)$/.test(s) ? s[0] + s.slice(1).toLowerCase() : s} ${/^[A-Z][a-z]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n}`;
  }
  return n.charAt(0).toUpperCase() + n.slice(1);
}

export function extract(messages, { official = [] } = {}) {
  const items = [];
  const marks = [];
  const stats = { messages: 0, people: 0, questions: 0, answered: 0, changes: 0, cancelled: 0, ignoredChanges: 0, repeats: 0, from: null, to: null };
  const people = new Set();
  const trusted = official.map((s) => s.trim().toLowerCase()).filter(Boolean);
  const cache = new Map();
  const isOfficial = (who) => {
    if (!cache.has(who)) cache.set(who, OFFICIAL.test(who) || trusted.some((n) => who.toLowerCase().includes(n)));
    return cache.get(who);
  };

  // Subject codes used anywhere in this chat, so "dbms" is understood as DBMS.
  const known = new Set(USUAL_CODES);
  for (const m of messages) for (const c of codesIn(m.text)) known.add(c);

  const said = new Map(); // what each person was last talking about
  let question = null; // the last question nobody has answered yet
  let lastTouched = null; // the item the group was last talking about

  const touch = (item, i, at) => { lastTouched = { item, i, at }; };

  // Finds the item a later message is talking about.
  function find(t, msg, { forChange }) {
    const all = [], near = [];
    for (const it of items) {
      if (it.status === 'off' || (it.status === 'cancelled' && !(forChange && t.day))) continue;
      const numbers = sameNumbers(t.labels, it.labels);
      if (numbers < 0 || subjectClash(t.subjects, it.subjects) || audienceClash(t.audience, it.audience)) continue;
      if (it.action === 'bring' && t.verb !== 'bring') continue;
      const subject = overlap(t.subjects, it.subjects);
      let score = 0;
      if (t.head) {
        if (t.head === it.head) score += 2;
        else if (family(t.head) === family(it.head)) score += 1.2;
        else if (EVENTS.includes(t.head) === EVENTS.includes(it.head) && (it.objects.has(t.head) || t.objects.has(it.head))) score += 0.8;
        else if (objectsOf(it.title).has(t.head)) score += 0.8;
        else continue;
      } else if (!subject) {
        if (it.head || overlap(new Set(wordsOf(t.name)), new Set(wordsOf(it.title))) < 2) continue;
        score += 1;
      }
      score += subject * 2 + numbers * 2 + jaccard(t.tokens, it.tokens);
      if (!subject && !numbers && !t.borrowed && namesClash(t.name, t.head, it.title, it.head)) score -= 1.6;
      const kind = sameKind(t.kind, it.kind);
      if (kindClash(t.kind, it.kind, numbers)) { near.push(it); continue; } // "Week 4 assignment" is not "Week 4 programming assignment"
      if (!kind) score -= 0.7;
      if (t.oldDays.some((d) => sameDay(d, it.due))) score += 3;
      // "Today's quiz is postponed": the day in front of the thing is the old day
      if (forChange && t.today && sameDay(it.due, msg.at)) score += 2;
      if (it.due < addDays(at0(msg.at), -4)) score -= 2.5; // long over
      all.push({ it, score, clear: (subject > 0 || numbers > 0) && kind });
    }
    all.sort((a, b) => b.score - a.score || b.it.touched - a.it.touched);
    if (!all.length || all[0].score < 1) {
      // Nothing fits exactly. Leave a note on the closest item instead of guessing.
      if (forChange && !t.kind.size) for (const x of near) if (x.due >= addDays(at0(msg.at), -4)) x.maybe = { by: msg.sender, at: msg.at, quote: msg.text };
      return null;
    }
    const best = all[0];
    // With nothing but "the assignment" to go on, the newest one is meant. Say so when there were others.
    const rivals = all.filter((x) => x !== best && best.score - x.score < 0.8 && x.it.status === 'open' && x.it.due >= at0(msg.at));
    if (rivals.length && !best.clear) {
      const newest = [best, ...rivals].sort((a, b) => b.it.touched - a.it.touched)[0];
      return { item: newest.it, unsure: true, rivals: [best, ...rivals].map((x) => x.it).filter((x) => x !== newest.it) };
    }
    return { item: best.it, unsure: false };
  }

  // Things to bring to an exam move when the exam moves.
  function follow(event, from, msg, kind) {
    for (const x of items) {
      if (x.action !== 'bring' || x === event || x.status !== 'open' || !sameDay(x.due, from)) continue;
      const tied = x.msg === event.msg || (x.about && family(x.about) === family(event.head) && !subjectClash(x.subjects, event.subjects));
      if (!tied) continue;
      const old = x.due;
      if (kind === 'cancelled') x.status = 'cancelled';
      else if (kind === 'waiting') x.status = 'moved';
      else x.due = dueOf(event.due, event.hasTime ? { h: event.due.getHours(), m: event.due.getMinutes() } : null);
      x.history.push({ kind, from: old, to: kind === 'changed' ? x.due : null, by: msg.sender, at: msg.at, quote: msg.text, official: isOfficial(msg.sender), withEvent: event.title });
    }
  }

  function change(item, t, msg, i, unsure) {
    const from = item.due, hadTime = item.hasTime;
    const entry = { from, fromTime: hadTime, by: msg.sender, at: msg.at, quote: msg.text, official: isOfficial(msg.sender), unsure };
    item.touched = i;
    if (t.cancel) {
      item.status = 'cancelled';
      item.history.push({ ...entry, to: null, kind: 'cancelled' });
      stats.cancelled++;
      follow(item, from, msg, 'cancelled');
      return true;
    }
    let due = null, hasTime = hadTime;
    if (t.day) {
      const time = t.sameTime ? null : t.time;
      let day = t.day.date;
      // "Postponed to Friday" cannot mean a Friday before the old date
      if (t.day.kind === 'weekday' && t.later && item.status === 'open') {
        while (at0(day) < at0(from)) day = addDays(day, 7);
        if (t.day.alt && at0(t.day.alt) <= at0(from)) t.day = { ...t.day, ambiguous: false, alt: null };
        if (t.day.alt && sameDay(t.day.alt, day)) t.day = { ...t.day, ambiguous: false, alt: null };
      }
      // One message, two dates: "Assignment 1 is extended to 8 Feb. Since enrolment is extended to 30 Jan, ..."
      const before = item.history[item.history.length - 1];
      if (before && before.at === msg.at && before.quote === msg.text && before.kind === 'changed' && at0(day) < at0(from)) return 'same';
      due = dueOf(day, time, time ? null : hadTime ? from : null);
      hasTime = !!time || hadTime;
    } else if (t.shift) {
      due = new Date(from.getTime() + (t.minus ? -1 : 1) * t.shift.minutes * MINUTE);
      hasTime = hadTime || t.shift.minutes % 1440 !== 0;
    } else if (t.time) {
      due = dueOf(from, t.time); hasTime = true;
    } else if (t.place) {
      if (item.place === t.place) return true;
      item.history.push({ ...entry, to: from, kind: 'place', place: t.place });
      item.place = t.place;
      stats.changes++;
      return true;
    } else if (t.moves) {
      if (item.status === 'moved') return true;
      item.status = 'moved';
      item.history.push({ ...entry, to: null, kind: 'waiting' });
      stats.changes++;
      follow(item, from, msg, 'waiting');
      return true;
    } else return false;
    const reopened = item.status !== 'open';
    if (due.getTime() === from.getTime() && !reopened) {
      if (!t.moves || !t.place || t.place === item.place) return 'same';
      item.history.push({ ...entry, to: from, kind: 'place', place: t.place }); // "Friday's quiz is shifted to LH 4"
      item.place = t.place;
      stats.changes++;
      return true;
    }
    if (sameDay(due, from) && !hadTime && !reopened) { Object.assign(item, { due, hasTime }); return 'same'; } // only adds the time
    Object.assign(item, { due, hasTime, status: 'open', ambiguous: !!t.day?.ambiguous, alt: t.day?.alt || null, mismatch: t.day?.mismatch || null });
    if (t.day) item.dateWords = t.day.raw;
    item.until = t.time?.until ? dueOf(due, t.time.until) : null;
    const lastEntry = item.history[item.history.length - 1];
    if (lastEntry && lastEntry.kind === 'changed' && lastEntry.at === msg.at && lastEntry.quote === msg.text) lastEntry.to = due; // "by 2 days. Now you can submit till 4 March."
    else { item.history.push({ ...entry, to: due, kind: 'changed' }); stats.changes++; }
    if (entry.official) { item.official = true; item.doubt = null; }
    item.holiday = items.some((x) => x.status === 'off' && offOn(x, due));
    if (!sameDay(from, due)) follow(item, from, msg, 'changed');
    return true;
  }

  function add(t, msg, i, who, part) {
    const action = t.off ? 'off' : t.head === 'fee' && t.verb === 'register' ? 'pay' : t.verb && !(t.verb === 'register' && t.event) ? t.verb : t.event ? 'attend' : t.finishBy && EVENTS.includes(t.head) ? 'do' : defaultAction(t.head);
    const vague = !t.head && !t.verb && !t.off && !t.order; // "Tomorrow is the last date guys!!"
    if (vague) t.name = 'Last date for something';
    const item = {
      id: items.length + 1, key: hash(`${dayKey(msg.at)} ${msg.at.getHours()}:${msg.at.getMinutes()}|${part}|${msg.text.slice(0, 80)}`),
      action, title: action === 'bring' && t.name ? t.name : polish(t.name || 'Something is due', t.subjects, t.labels), quote: msg.text, line: t.text, by: msg.sender, at: msg.at, msg: i, touched: i,
      official: who, audience: t.audience, head: t.head, objects: t.objects, subjects: t.subjects, labels: t.labels, kind: t.kind, tokens: t.tokens,
      about: action === 'bring' ? t.head : null,
      due: dueOf(t.day.date, t.time), hasTime: !!t.time, until: t.time?.until ? dueOf(t.day.date, t.time.until) : null,
      ambiguous: !!t.day.ambiguous, alt: t.day.alt || null, mismatch: t.day.mismatch || null, clash: t.day.clash || null, yearTypo: t.day.yearTypo || null, monthFirst: !!t.day.monthFirst, dateWords: t.day.raw, assumedTime: !!t.time?.assumed, asap: !!t.asap, vague,
      amount: t.amount, lateFee: t.lateFee, place: t.place, repeats: 1, sayers: [msg.sender], asked: 0, doubt: null, maybe: null, history: [], status: 'open',
    };
    if (items.some((x) => x.status === 'off' && offOn(x, item.due)) && !t.off) item.holiday = true;
    items.push(item);
    return item;
  }

  // Is this a class matter, or just people talking?
  function matters(t, who, msg) {
    if (t.day.date < at0(msg.at) || t.past) return false;
    // Borrowed topics need a real instruction: not "available for download from the 12th", not "check by the 3rd"
    if (t.borrowed && !t.deadline && /\b(?:available|download\w*|tentative\w*|released|published|announced|check|contact|wait|refund\w*|credited|reply|write to)\b/i.test(t.text)) return false;
    if (t.release && !t.deadline && !/\b(?:exam|test|quiz|viva)s?\b[^.]*\bon\b/i.test(t.text)) return false;
    if (t.info && !t.deadline && !t.by && !(t.event && !t.borrowed)) return false;
    if (!who && t.personal && !t.deadline) return false;
    if (t.order && !t.head) return who && (t.by || t.deadline || t.day.today);
    if (!t.head && !t.verb) return t.deadline && /\b(?:deadline|last (?:date|day)|due|submission)\b/i.test(t.text);
    if (!t.head) return who || t.by || t.deadline || t.verb === 'bring' && !/\b(?:me|him|her|us|it|them|food|money|u)\b/i.test(t.text);
    // From a classmate, a loose word such as "class" or "report" needs something firmer next to it.
    if (!who && ['class', 'meeting', 'lab', 'report', 'project', 'interview', 'review', 'certificate', 'form', 'presentation', 'fee', 'event', 'demo', 'session'].includes(t.head)) {
      return t.subjects.size > 0 || t.by || t.deadline || Object.keys(t.labels).length > 0 || Object.keys(t.audience).length > 0 || t.fullName && !!t.verb;
    }
    return true;
  }

  function sameThing(t, msg, i) {
    for (let k = items.length - 1; k >= 0; k--) {
      const it = items[k];
      if (it.status === 'cancelled' || it.status === 'off') continue;
      const bringing = t.verb === 'bring';
      if (bringing !== (it.action === 'bring')) continue;
      const numbers = sameNumbers(t.labels, it.labels);
      if (numbers < 0 || subjectClash(t.subjects, it.subjects) || audienceClash(t.audience, it.audience)) continue;
      const alike = jaccard(wordsOf(t.name), wordsOf(it.title));
      const kin = t.head && it.head && family(t.head) === family(it.head);
      // A title and its own first line may differ in detail; two separate notices may not.
      if (kindClash(t.kind, it.kind, numbers) && !(it.msg === i && !(t.kind.size && it.kind.size))) continue;
      const same = sameDay(t.day.date, it.due) && it.status === 'open';
      if (same) {
        const tied = overlap(t.subjects, it.subjects) > 0 || numbers > 0;
        // One notice about "Week 6 assignment" that also says "a small assignment of 10 points"
        const oneNotice = it.msg === i && t.head === it.head && !t.subjects.size && !counted(t.labels) !== !counted(it.labels);
        if (bringing ? alike >= 0.4 : (kin && (tied || oneNotice || !namesClash(t.name, t.head, it.title, it.head))) || alike >= 0.6) return { it, same };
        continue;
      }
      // The same thing, said again with another day
      if ((it.due < at0(msg.at) && it.status !== 'moved') || bringing || !kin || t.head !== it.head) continue;
      if (EVENTS.includes(t.head) !== EVENTS.includes(it.head) || (it.action === 'attend') !== !!t.event) continue;
      const named = numbers > 0 && Object.keys(t.labels).length === Object.keys(it.labels).length;
      const subject = t.subjects.size === it.subjects.size && (t.subjects.size === 0 || overlap(t.subjects, it.subjects) === t.subjects.size);
      if (subject && (named || (ONE_OF_A_KIND.has(t.head) && !Object.keys(t.labels).length && !Object.keys(it.labels).length && alike >= (t.subjects.size ? 0.3 : 0.6)))) return { it, same };
    }
    return null;
  }

  messages.forEach((msg, i) => {
    const mark = { role: 'chat', item: null };
    marks.push(mark);
    stats.messages++;
    people.add(msg.sender);
    if (!WORTH.test(msg.text)) return;

    const who = isOfficial(msg.sender);
    const { text } = toEnglish(msg.text), at = sentOn(text, msg.at);
    const all = sentences(text);
    const whole = audienceOf(all[0] || '');
    const prev = said.get(msg.sender);
    // People split one notice over several messages: "DBMS assignment 2 uploaded" ... "last date 18th".
    let ctx = prev && msg.at - prev.at < 15 * MINUTE && i - prev.i < 12 ? { ...prev.ctx, far: true } : null;
    let mine = null; // the last item this message made or changed
    const set = (role, item) => { if (mark.role === 'chat' || mark.role === 'question' || role === 'change') mark.role = role; mark.item = item || mark.item; };

    all.forEach((s, n) => {
      if (isQuestion(s, who)) return ask(s, i, msg, mark, ctx);
      clauses(s, at, known).forEach((c, k) => {
        const r = readClause(c, at, known);
        if (!Object.keys(r.audience).length) r.audience = whole;
        if (r.cancel && r.day && /\b(?:no|cancel+ed|called off)\b/i.test(c)) r.oldDays.push(r.day.date);
        r.today = /\btoday'?s?\b/i.test(c);
        r.moves = /\b(?:post ?poned?|re-?schedul\w*|shifted|moved|preponed?|pushed|deferred|put off)\b/i.test(c);
        r.later = /\b(?:post ?poned?|extended|pushed|deferred|put off)\b/i.test(c);
        r.minus = /\bprepone\w*|\badvanced\b|\bearlier\b/i.test(c);

        // A bare answer: "is the fee due 24th?" ... "yes 24th"
        const short = wordsOf(c).length <= 4;
        const answering = question && !r.head && short && question.sender !== msg.sender && msg.at - question.at < 6 * HOUR && i - question.i < 25;
        const t = withContext(r, answering ? question.ctx : ctx);
        if (r.head || r.subjects.size) {
          const noun = r.name && r.head ? r.name.split(' ').slice(-1)[0].toLowerCase() : null;
          if (r.head) ctx = { ...t, noun, far: false };
          if (who || !r.personal) said.set(msg.sender, { ctx: ctx || t, at: msg.at, i });
        }

        const classes = r.head === 'class' && !r.subjects.size && ONLY_CLASSES.test(c); // "All classes are cancelled tomorrow"
        if (isDayOff(c, who) && (r.day || r.range) && (!r.head || classes)) {
          const [from, end] = r.range || [r.day.date, null];
          if (from < at0(msg.at) && !(end && end >= at0(msg.at))) return;
          mine = items.find((x) => x.action === 'off' && sameDay(x.due, from));
          if (!mine) {
            mine = add({ ...r, day: { ...(r.day || {}), date: from, raw: r.day?.raw || '', ambiguous: false, alt: null }, off: true, name: classes ? 'No classes' : 'Holiday', time: null }, msg, i, who, `${n}.${k}`);
            mine.status = 'off';
          }
          if (end) mine.end = at0(end);
          for (const x of items) if (x.status === 'open' && offOn(mine, x.due)) x.holiday = true;
          set('task', mine);
          return;
        }
        // "No need to submit the record tomorrow": never a new task, and a warning on the one it is about
        if (r.noNeed && !r.change && !r.cancel) {
          const hit = who && (t.head || t.subjects.size) ? find(t, msg, { forChange: true }) : null;
          if (hit && hit.item.msg !== i && (!r.verb || hit.item.action === r.verb)) { hit.item.maybe = { by: msg.sender, at: msg.at, quote: msg.text }; set('repeat', hit.item); }
          return;
        }
        if (/\b(?:swapp?ed|interchanged|exchanged)\b/i.test(c) && EVENTS.includes(r.head)) return; // which class moves where is not said clearly enough
        // "It has not been extended. Please ignore my previous announcement."
        if (r.takeBack) {
          const last = [...items].reverse().find((x) => x.msg !== i && x.history.some((h) => h.by === msg.sender && msg.at - h.at < 2 * 24 * HOUR));
          if (last) {
            const undone = last.history[last.history.length - 1];
            if (undone.from) Object.assign(last, { due: undone.from, hasTime: !!undone.fromTime, status: 'open' }); else last.status = 'cancelled';
            last.history.push({ kind: 'undone', from: undone.to, to: undone.from, by: msg.sender, at: msg.at, quote: msg.text, official: who });
            stats.changes++;
            mine = last; set('change', last); touch(last, i, msg.at);
          }
          return;
        }
        if (r.kept && !r.change) return; // "review date unchanged", "no extension"
        // "We could not hold the session on Monday. We will have it tomorrow at 6": cancelled, then moved, in one message
        if (mine && mine.status === 'cancelled' && mine.touched === i && t.day && !r.cancel && (!r.head || family(r.head) === family(mine.head)) && at0(t.day.date) >= at0(msg.at)) {
          if (change(mine, { ...t, cancel: false }, msg, i, false)) { set('change', mine); touch(mine, i, msg.at); }
          return;
        }

        if (r.cancel || r.change) {
          let hit = t.head || t.subjects.size ? find(t, msg, { forChange: true }) : null;
          // "Postponed to Monday" alone: whatever the group was just talking about
          if (!hit && !r.head && !r.subjects.size && (r.day || r.shift || r.moves || r.cancel) && lastTouched && i - lastTouched.i < 30 && msg.at - lastTouched.at < 24 * HOUR && !strangers(withoutDates(c, r.spans)).some((w) => !lastTouched.item.tokens.includes(w))) hit = { item: lastTouched.item, unsure: true };
          // The class rep's word stands until the class rep or staff change it. Anyone else's becomes a warning.
          if (hit && !who && hit.item.official) {
            if (!(t.day && sameDay(t.day.date, hit.item.due) && !r.cancel)) hit.item.doubt = { by: msg.sender, at: msg.at, quote: msg.text, date: r.cancel ? null : t.day?.date || null, cancelled: r.cancel, moved: !r.cancel && !t.day };
            set('repeat', hit.item);
            mine = hit.item; touch(mine, i, msg.at);
            return;
          }
          if (hit) {
            const done = change(hit.item, t, msg, i, hit.unsure);
            for (const x of hit.rivals || []) x.maybe = { by: msg.sender, at: msg.at, quote: msg.text };
            if (done === 'same') { repeat(hit.item, msg, who); set('repeat', hit.item); } else if (done) set('change', hit.item);
            if (done) { mine = hit.item; touch(mine, i, msg.at); return; }
          } else if (r.cancel) {
            if (t.day && t.head && EVENTS.includes(t.head)) { // "No DBMS class tomorrow" is worth knowing by itself
              mine = add({ ...t, verb: null, event: true, time: t.time }, msg, i, who, `${n}.${k}`);
              mine.status = 'cancelled';
              mine.history.push({ kind: 'cancelled', from: mine.due, to: null, by: msg.sender, at: msg.at, quote: msg.text, official: who, first: true });
              stats.cancelled++;
              set('change', mine);
            } else stats.ignoredChanges++;
            return;
          } else if (!r.day) {
            // "DBMS exam is postponed", and the first announcement was never in this chat
            const old = r.oldDays.find((d) => d >= at0(msg.at)) || null;
            if ((who || old) && (r.moves || r.shift) && r.head && r.fullName) {
              mine = add({ ...t, day: { date: old || msg.at, raw: '' }, time: null }, msg, i, who, `${n}.${k}`);
              Object.assign(mine, { status: 'moved', noDate: !old });
              mine.history.push({ kind: 'waiting', from: old && mine.due, to: null, by: msg.sender, at: msg.at, quote: msg.text, official: who, first: true });
              stats.changes++;
              set('change', mine);
              touch(mine, i, msg.at);
            } else stats.ignoredChanges++;
            return;
          }
        }

        // "Batch 1 on 17 Dec and batch 2 on 18 Dec, both at 9 am", "All at 9.30 am"
        const shared = r.time && /\b(?:both|all|each)\b[^.\n]{0,24}$/i.test(c.slice(0, r.time.index));
        const setShared = () => { for (const x of items) if ((x.msg === i || x.touched === i) && !x.hasTime && x.due) { x.due = dueOf(x.due, r.time); x.hasTime = true; } };
        if (!t.day) {
          if (shared) setShared();
          // "Exam starts 9:30 am." and "Venue: LH 3" belong to what was just announced
          if (mine && mine.msg === i && !r.verb) {
            if (r.time && !mine.hasTime && !r.sameTime) { mine.due = dueOf(mine.due, r.time); mine.hasTime = true; mine.until = r.time.until ? dueOf(mine.due, r.time.until) : null; }
            if (r.place && !mine.place) mine.place = r.place;
          }
          if (mine && mine.msg === i) { mine.lateFee ||= r.lateFee; if (mine.head === 'fee') mine.amount ||= r.amount; }
          return;
        }
        if (!matters(t, who, msg)) return;

        const twin = sameThing(t, msg, i);
        // "Register today!" about something that closes later is a nudge, not a new deadline
        const nudge = !twin?.same && t.day.today && !t.time && !t.by && !t.deadline && !t.asap && t.verb && items.find((x) => x.status === 'open' && x.due >= at0(msg.at) && x.head && family(x.head) === family(t.head) && sameNumbers(t.labels, x.labels) >= 0 && !subjectClash(t.subjects, x.subjects));
        if (nudge) { repeat(nudge, msg, who); set('repeat', nudge); mine = nudge; touch(nudge, i, msg.at); return; }
        if (twin && twin.same) {
          const it = twin.it;
          if (t.time && !it.hasTime) { it.due = dueOf(it.due, t.time); it.hasTime = true; }
          if (it.msg !== i) { if (answering) set('answer', it); else { repeat(it, msg, who, t, i); set('repeat', it); } }
          it.place ||= t.place; it.amount ||= t.amount; it.lateFee ||= t.lateFee;
          if (answering) question = null;
          mine = it; touch(it, i, msg.at);
          return;
        }
        if (twin) {
          const it = twin.it;
          if (it.msg === i) return; // two days for one thing in one message: the first stands
          if (it.official && !who) { // a classmate disagrees with the class rep: keep the official day, show the doubt
            it.doubt = { by: msg.sender, at: msg.at, quote: msg.text, date: t.day.date };
            set('repeat', it);
          } else if (change(it, t, msg, i, false)) set('change', it);
          mine = it; touch(it, i, msg.at);
          return;
        }
        mine = add(t, msg, i, who, `${n}.${k}`);
        if (r.change) { // the change is in this chat but the first announcement is not
          mine.history.push({ kind: 'changed', from: null, to: mine.due, by: msg.sender, at: msg.at, quote: msg.text, official: who, first: true });
          stats.changes++;
        }
        set(r.change ? 'change' : 'task', mine);
        if (answering) { question = null; mine.asked++; }
        if (shared) setShared();
        touch(mine, i, msg.at);
      });
    });

    // A late "Register today" in the same message as its real closing date
    dropNudges(i);
  });

  function repeat(item, msg, who, t, i) {
    item.repeats++; stats.repeats++;
    if (!item.sayers.includes(msg.sender)) item.sayers.push(msg.sender);
    // Once the class rep confirms what a classmate said, the class rep's message is the one to show
    if (who && !item.official && t) Object.assign(item, { by: msg.sender, at: msg.at, quote: msg.text, line: t.text, msg: i, touched: i, title: t.fullName ? polish(t.name, t.subjects, t.labels) : item.title });
    if (who) item.official = true;
  }

  // Counts questions about a date, and whether the chat had already answered them.
  function ask(s, i, msg, mark, ctx) {
    const r = readClause(s, msg.at, known);
    const aboutDates = r.day || r.deadline || r.change || r.cancel || /\b(?:when|which day|what (?:day|date|time)|time|date|deadline|last (?:date|day)|due|eppo|kab|today|tomorrow)\b/i.test(s);
    if (!r.head && !r.subjects.size && strangers(withoutDates(s, r.spans)).length) return; // "turf today?"
    if (!aboutDates || /\b(?:portions?|syllabus|chapters?|pages?|hard ?copy|soft ?copy|how many)\b/i.test(s) || !(r.head || r.verb || r.day || r.deadline || r.subjects.size)) return;
    stats.questions++;
    mark.role = 'question';
    const t = withContext(r, r.head || r.subjects.size ? null : ctx);
    let hit = t.head || t.subjects.size ? find({ ...t, oldDays: r.day ? [r.day.date] : [] }, msg, { forChange: false }) : null;
    if (!hit && !r.head && !r.subjects.size && lastTouched && i - lastTouched.i < 20 && msg.at - lastTouched.at < 12 * HOUR) hit = { item: lastTouched.item };
    if (hit) { hit.item.asked++; stats.answered++; mark.item = hit.item; mark.answered = true; }
    const about = hit ? { ...hit.item, name: hit.item.title, fullName: true } : t;
    question = about.head ? { ctx: about, at: msg.at, i, sender: msg.sender } : null;
  }

  function dropNudges(i) {
    for (let k = items.length - 1; k >= 0 && items[k].msg === i; k--) {
      const x = items[k];
      if (x.hasTime || !sameDay(x.due, x.at) || !['register', 'pay', 'submit'].includes(x.action) || BY.test(x.quote.slice(0, x.quote.search(/\btoday\b/i)))) continue;
      if (items.some((y) => y !== x && y.msg === i && y.due > x.due && y.head && x.head && (family(y.head) === family(x.head) || y.action === x.action))) items.splice(k, 1);
    }
  }

  stats.people = people.size;
  if (messages.length) { stats.from = messages[0].at; stats.to = messages[messages.length - 1].at; stats.days = Math.max(1, Math.round((stats.to - stats.from) / DAY_MS)); }
  items.forEach((it, k) => { it.id = k + 1; });
  // Two items made from the same message part would share a key
  const seen = new Map();
  for (const it of items) { const n = seen.get(it.key) || 0; seen.set(it.key, n + 1); if (n) it.key += `-${n}`; }
  return { items, stats, marks };
}

export { dayKey, DEADLINE, placeIn, moneyIn };
