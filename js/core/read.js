// Reads one message: splits it into sentences and works out what each one says.
import { findDates, findTimes, findShift } from './dates.js';
import {
  OBJECTS, EVENTS, VERBS, DEADLINE, BY, CANCEL, CHANGE, NO_CHANGE, TAKE_BACK, INFO_ONLY, RELEASE, ALREADY, CONDITION, SMALL_TALK, PAST, PERSONAL,
  objectsOf, wordsOf, subjectsOf, labelsOf, kindOf, DEPTS,
} from './words.js';
import { nameOf } from './names.js';

const ABBR = /\b(?:dr|mr|mrs|ms|prof|rs|no|st|vs|etc|eg|ie|i\.e|e\.g|a\.\s?m|p\.\s?m|dept|sec|reg|govt|asst|hrs?|mins?|(?<!\d\s?)(?<!(?:st|nd|rd|th)\s)(?:jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)|ext|ch|sem|yr)\.$/i;
const UNFINISHED = /\b(?:the|a|an|by|at|in|for|to|of|and|or|your|you|on|is|are|be|been|will|this|their|after|before|till|until|between|from|than|have|has|not|which|that|with|as|if|when|please)$/i;

export function sentences(text) {
  // Portals and emails wrap long lines. A line that stops in the middle belongs with the next one.
  const lines = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const prev = lines[lines.length - 1];
    if (prev && (UNFINISHED.test(prev) || (/^[a-z(]/.test(line) && (/,$/.test(prev) || (prev.length >= 35 && !/[.!?:]$/.test(prev)))))) lines[lines.length - 1] = `${prev} ${line}`;
    else lines.push(line);
  }
  const out = [];
  for (const line of lines) {
    let start = 0;
    for (const m of line.matchAll(/[.!?]+(?=\s)/g)) {
      const piece = line.slice(start, m.index + 1);
      const newOne = /^\s+[A-Z][a-z]/.test(line.slice(m.index + 1));
      if (m[0] === '.' && (/^\s*\d{1,2}\.$/.test(piece) || (ABBR.test(piece) && !(newOne && /(?:hrs?|mins?|[ap]\.?\s?m)\.$/i.test(piece))))) continue;
      out.push(line.slice(start, m.index + m[0].length).trim());
      start = m.index + m[0].length;
    }
    out.push(line.slice(start).trim());
  }
  return out.filter(Boolean);
}

// ---------- questions ----------
const LEAD = '^(?:(?:guys|hey|hi|hello|bro|dude|da|di|sir|ma\'?am|pls|please|and|so|but|also|ok|wait|friends)[\\s,]+)*';
const ASKS = new RegExp(LEAD + "(?:is there|is|are|was|when|what|whats|what's|whens|when's|does|do|did|can|could|will|would|has|have|had|which|where|how|shall|should|who|whose|why)\\b", 'i');
const ASKS_PLAINLY = new RegExp(LEAD + "(?:(?:when|what|which|where|how)(?:'?s)?\\s+(?:is|are|was|time|date|day|the|many|much)\\b|when's\\b)|\\b(?:any ?one|any1|any ?body|some ?one)\\s+(?:know|knows|has|have|having|got|tell|share|send)\\b|^(?:is|are) there\\b|\\b(?:eppo|eppa|enna date|kab hai|kab tak|kab)\\b", 'i');

export function isQuestion(text, official = false) {
  const t = text.trim();
  if (official && /\b(?:ok(?:ay)?|right|clear|understood|got it)\s*\?+$/i.test(t) && VERBS.some(([, re]) => re.test(t))) return false; // "Submit by Friday, ok?"
  if (!official && t.length < 90 && /\b(?:right|correct|no|ah|aa|or what|or not)$/i.test(t) && /\d|day\b|tomorrow|tmrw|\b(?:date|deadline|due)\b/i.test(t)) return true; // "both tomorrow right"
  return /\?[\s\u{1F000}-\u{1FFFF}]*$/u.test(t) || (ASKS.test(t) && t.includes('?')) || ASKS_PLAINLY.test(t);
}

// ---------- who it is for ----------
const YEARS = { '1st': 1, first: 1, i: 1, '2nd': 2, second: 2, ii: 2, '3rd': 3, third: 3, iii: 3, '4th': 4, fourth: 4, final: 4, iv: 4 };
const one = (list) => (list.length > 1 ? list : list[0]);
const uniq = (list) => [...new Set(list)];

export function audienceOf(text) {
  const a = {};
  const Y = '(?:1st|2nd|3rd|4th|first|second|third|fourth|final)';
  const yr = new RegExp(`\\b(${Y}(?:\\s*(?:,|and|&|\\/|or)\\s*${Y})*)\\s*-?\\s*(?:yr|yrs|year|years)\\b(?!\\s*(?:project|of))`, 'i').exec(text) || /\b((?:I|II|III|IV)(?:\s*(?:,|and|&|\/)\s*(?:I|II|III|IV))*)\s*-?\s*(?:yr|yrs|year|years)\b/i.exec(text);
  if (yr) a.year = one(uniq(yr[1].toLowerCase().split(/\s*(?:,|and|&|\/|or)\s*/).map((w) => YEARS[w]).filter(Boolean)));
  const dept = new RegExp(`\\b(${DEPTS})\\b`).exec(text);
  const many = '([A-F](?:\\s*(?:,|and|&|\\/)\\s*[A-F])*)';
  const sec = new RegExp(`\\bsec(?:tion)?s?\\s*-?\\s*${many}\\b`, 'i').exec(text) || new RegExp(`\\b(?:${DEPTS}|IT)\\s*-\\s*${many}\\b`).exec(text) || new RegExp(`\\b(?:${DEPTS})\\s+${many}\\b(?!\\s+[a-z])`).exec(text) || /\b([A-F])\s+sec(?:tion)?\b/i.exec(text);
  if (sec) a.section = one(uniq(sec[1].toUpperCase().split(/\s*(?:,|AND|&|\/)\s*/).filter((x) => /^[A-F]$/.test(x))));
  if (dept) a.dept = dept[1];
  const batch = /\bbatch\s*-?\s*(\d|[A-D]\d?)\b(?!\s*(?:of|batch))/i.exec(text) || /\b([A-D]\d)\s+batch\b/i.exec(text);
  if (batch) a.batch = batch[1].toUpperCase();
  if (/\b(hostellers?|hostelites?|hostel students|hostel fees?|mess fees?)\b/i.test(text)) a.stay = 'hostel';
  else if (/\bday ?scholars?\b/i.test(text)) a.stay = 'day';
  return a;
}

// 'yes', 'no', or 'unknown' for whether an item is meant for this student.
export function appliesTo(item, profile = {}) {
  const keys = Object.keys(item.audience || {});
  let unknown = false;
  for (const k of keys) {
    const mine = profile[k];
    if (mine === undefined || mine === '' || mine === null) { unknown = true; continue; }
    if (![].concat(item.audience[k]).some((x) => String(x).toUpperCase() === String(mine).toUpperCase())) return 'no';
  }
  return keys.length && unknown ? 'unknown' : 'yes';
}

// ---------- money and place ----------
const RUPEES = '(?:₹|\\brs\\.?|\\binr)\\s*([\\d,]{2,9})(?:\\.\\d\\d)?|\\b([\\d,]{2,9})\\s*(?:rupees|rs\\b|\\/-)';
const number = (m) => (m ? +(m[1] || m[2] || '').replace(/,/g, '') || null : null);
export function moneyIn(text) {
  const late = new RegExp(`\\b(?:late fees?|fine|penalty|late payment)\\b[^.₹\\d\\n]{0,24}(?:${RUPEES})|(?:${RUPEES})\\s*(?:late fees?|fine|penalty)`, 'i').exec(text);
  const lateFee = late ? +(late.slice(1).find(Boolean) || '').replace(/,/g, '') || null : null;
  const rest = late ? text.slice(0, late.index) + text.slice(late.index + late[0].length) : text;
  return { amount: number(new RegExp(RUPEES, 'i').exec(rest)), lateFee };
}

export function placeIn(text) {
  const m = /\b(?:venue|place|location|room|hall)\s*(?:is|[:\-–])\s*(?:the\s+|at\s+|in\s+)?([^.,;\n]{2,40})/i.exec(text)
    || /\b(?:in|at|to)\s+(?:the\s+)?((?:[A-Z][\w-]*\s+){0,2}(?:seminar hall|auditorium|staff room|department office|dept office|college office|office|library|google classroom|classroom|lms|teams|moodle|college portal|portal|lh\s?-?\d+|room\s?(?:no\.?\s?)?\w?-?\d+|lab\s?\d+|[a-z]+ block))\b/i.exec(text);
  return m ? m[1].replace(/\s{2,}/g, ' ').trim() : null;
}

// ---------- one sentence ----------
const URL = /https?:\s*\/\/\s*\S+|\bwww\.\S+|\S+@\S+\.\w+/gi;
const hasThing = (s) => objectsOf(s).size > 0 || VERBS.some(([, re]) => re.test(s));

// "DBMS and OS assignments are due on 5th and 7th respectively": pairs them up in order.
function respectively(s, at, known) {
  if (!/\brespectively\b/i.test(s)) return null;
  const dates = findDates(s, at).filter((d) => d.kind !== 'relative' || !d.asap);
  const nouns = [...s.matchAll(/\b(?:assignments?|quiz|lab|test|week|unit|module|experiment|review)\s*-?\s*\d{1,2}\b/gi)].map((m) => m[0]);
  const codes = [...subjectsOf(s, known)];
  const things = nouns.length === dates.length ? nouns : codes.length === dates.length ? codes.map((c) => `${c} ${[...objectsOf(s)][0] || ''}`.trim()) : [];
  if (dates.length < 2 || things.length !== dates.length) return null;
  const times = findTimes(s);
  return things.map((t, k) => {
    const near = times.find((x) => x.index >= dates[k].end && x.index < (dates[k + 1]?.index ?? s.length));
    return `${t} ${EVENTS.some((e) => OBJECTS[e][0].test(t)) ? 'is on' : 'deadline is'} ${dates[k].raw}${near ? `, ${near.raw}` : ''}`;
  });
}

// "DBMS exam on 5th and OS exam on 7th" is two statements in one sentence.
export function clauses(s, at, known) {
  const thing = (x) => hasThing(x) || subjectsOf(x, known).size > 0 || Object.keys(audienceOf(x)).length > 0;
  const whole = findDates(s, at);
  if (whole.length < 2) return [s];
  const pairs = respectively(s, at, known);
  if (pairs) return pairs;
  for (const m of s.matchAll(/\s*(?:;|,|\band\b|&|\bthen\b)\s+/gi)) {
    if (whole.some((d) => m.index < d.end && m.index + m[0].length > d.index)) continue; // the comma in "March 15, 2018"
    const left = s.slice(0, m.index), right = s.slice(m.index + m[0].length);
    if (hasThing(left) && thing(right) && findDates(left, at).length && findDates(right, at).length) return [left, ...clauses(right, at, known)];
  }
  return [s];
}

// The day a sentence is about. In "open from 2 Aug until 23 Aug" it is the 23rd;
// in "exams from 5 Jan to 8 Jan" it is the 5th.
function pickDay(s, dates, { change, event }) {
  const use = dates.filter((d) => !d.neg && !(d.from && (change || !event)));
  if (!use.length) return event && !change ? dates.find((d) => d.from && !d.neg) || null : null;
  const by = use.filter((d) => BY.test(s.slice(0, d.index)));
  if (change) return use.find((d) => /\b(?:to|till|until|up ?to|on|is|now)\s*:?\s*(?:the\s+|this\s+|next\s+|coming\s+)?$/i.test(s.slice(0, d.index))) || use[use.length - 1];
  if (event) return use.find((d) => d.kind === 'explicit') || use[0];
  if (by.length) return by[0];
  return use.find((d) => d.kind === 'explicit') || use[0];
}

// The time nearest to that day, with no other day in between.
function pickTime(s, dates, times, day, event) {
  const joined = (a, b) => a && b && /^\s*(?:to|-|–|till|until)\s*$/i.test(s.slice(a.end, b.index));
  let k = day ? -1 : 0, gap = Infinity;
  if (day) {
    times.forEach((t, i) => {
      const [lo, hi] = t.index >= day.end ? [day.end, t.index] : [t.end, day.index];
      if (dates.some((d) => d !== day && d.index >= lo && d.end <= hi)) return;
      const g = hi - lo + (t.index < day.index ? 5 : 0);
      if (g < gap) { gap = g; k = i; }
    });
  }
  if (k < 0 || !times[k]) return null;
  if (joined(times[k - 1], times[k])) return event ? { ...times[k - 1], until: times[k] } : times[k];
  if (joined(times[k], times[k + 1])) return event ? { ...times[k], until: times[k + 1] } : times[k + 1];
  return times[k];
}

export function readClause(raw, at, known) {
  const blank = (m) => ' '.repeat(m.length);
  const s = raw.replace(URL, blank).replace(/\([^()]*\)/g, (m) => (findDates(m, at).length || findTimes(m).length || m.length < 25 ? m : blank(m)))
    .replace(CONDITION, blank).replace(ALREADY, blank).replace(SMALL_TALK, blank);
  const dates = findDates(s, at);
  const times = findTimes(s);
  const shift = findShift(s);
  const objects = objectsOf(s);
  const kept = !!NO_CHANGE.test(s);
  const plain = kept ? s.replace(new RegExp(NO_CHANGE.source, 'gi'), ' ') : s;
  const change = CHANGE.test(plain);
  const cancel = CANCEL.test(plain);
  const verb = VERBS.map(([k, re]) => [k, s.search(re)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1])[0]?.[0] || null;
  const spans = [...dates, ...times, ...(shift ? [shift] : [])];
  const named = nameOf(s, spans, { action: verb, objects });
  // "Exam fee" is about a fee and "fee registration form" is about a form: the last noun decides.
  let head = named.head || [...objects][0] || null;
  // "Register for the exam" is about registering, not about the exam day
  if (verb === 'register' && EVENTS.includes(head) && !named.name.toLowerCase().includes('registration')) { head = 'registration'; named.name = `${named.name} registration`; named.full = true; }
  const event = EVENTS.includes(head) && !['submit', 'pay', 'register', 'bring'].includes(verb) && !(DEADLINE.test(s) && !dates.some((d) => d.from));
  let day = pickDay(s, dates, { change, event });
  // "Date extended, register today!": today is when to act, not the new date
  if (change && !cancel && day?.today && !/\b(?:to|till|until|is|now)\s*$/i.test(s.slice(0, day.index))) day = null;
  return {
    text: raw, spans, objects, head, verb, event, change, cancel, kept, shift, day,
    oldDays: dates.filter((d) => d.neg || (change && d.from)).map((d) => d.date),
    time: pickTime(s, dates, times, day, event), sameTime: /\bsame time\b/i.test(s),
    name: named.name, fullName: named.full, bare: named.bare,
    labels: labelsOf(s, spans), kind: kindOf(named.name), subjects: subjectsOf(s, known), tokens: wordsOf(s),
    deadline: DEADLINE.test(s), by: !!day && BY.test(s.slice(0, day.index)),
    takeBack: TAKE_BACK.test(s), info: INFO_ONLY.test(s), release: RELEASE.test(s) && !VERBS.some(([, re]) => re.test(s.replace(new RegExp(RELEASE.source, 'gi'), ' '))), past: PAST.test(s), personal: PERSONAL.test(s),
    asap: !!day?.asap, audience: audienceOf(raw), place: placeIn(s), ...moneyIn(s),
  };
}

export const defaultAction = (head) => (head && OBJECTS[head] ? OBJECTS[head][1] : 'do');
