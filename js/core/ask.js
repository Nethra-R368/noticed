// Answers questions such as "when is dbms due?" or "anything tomorrow?" from the list.
// It works on titles only, so it gives the same answers from a shared class link.
// It never guesses: when nothing fits, it says so.
import { toEnglish, objectsOf, subjectsOf, codesIn, labelsOf, kindOf, wordsOf, OBJECTS, USUAL_CODES, isDayOff } from './words.js';
import { findDates, at0, addDays, sameDay } from './dates.js';
import { day } from './say.js';

const FAMILY = { registration: 'form', form: 'form', fee: 'fee', exam: 'exam', test: 'exam', quiz: 'exam', viva: 'exam', assignment: 'work', record: 'record', report: 'report', session: 'talk', seminar: 'talk', class: 'class', lab: 'lab' };
const EMPTY = new Set(('when what which whats is are was the any anything something everything there due date deadline last day time for to of in on this that next coming our my me i we you do does did have has had get got tell know anyone ' +
  'submit submission submitting pay paying please pls bro da guys sir how much many still now today tomorrow tonight week pending left upcoming happening list all show give be will can should need needs ' +
  'college holiday leave free enna eppo eppa edhavathu yedhavathu iruka irukka kab kya koi kuch hai ' +
  'changed change changes update updates postponed extended cancelled news new latest who where').split(' '));

const features = (title, known) => ({ objects: objectsOf(title), subjects: subjectsOf(title, known), labels: labelsOf(title), kind: kindOf(title), words: wordsOf(title) });
const meets = (a, b) => [...a].some((x) => b.has(x));
const near = (a, b) => a === b || (a.length > 3 && b.length > 3 && (a.startsWith(b.slice(0, -1)) || b.startsWith(a.slice(0, -1))));

export function ask(question, items, now) {
  const text = toEnglish(question.trim()).text.replace(/\bwhats\b/gi, 'what is');
  if (!text) return { kind: 'empty', items: [] };
  const known = new Set(USUAL_CODES);
  for (const it of items) for (const c of codesIn(it.title)) known.add(c);
  const q = features(text, known);
  const today = at0(now);
  const byDue = (a, b) => (a.noDate ? 1 : 0) - (b.noDate ? 1 : 0) || at0(a.due) - at0(b.due) || (b.status === 'off') - (a.status === 'off') || a.due - b.due;
  const ahead = (it) => it.noDate || it.due >= today;
  const plain = wordsOf(text).filter((w) => !EMPTY.has(w) && !Object.values(OBJECTS).some(([re]) => re.test(w)) && !known.has(w.toUpperCase()) && !/^\d+$/.test(w));
  const about = q.subjects.size > 0 || plain.length > 0 || Object.keys(q.labels).length > 0;

  // "What changed?"
  if (!about && !q.objects.size && /\b(?:chang\w*|updat\w*|postpon\w*|extend\w*|cancel\w*|news|moved)\b/i.test(text)) {
    const list = items.filter((it) => it.history.length && ahead(it)).sort((a, b) => last(b) - last(a));
    return { kind: 'changes', items: list, label: list.length ? 'Changed, latest first' : 'Nothing still ahead has changed.' };
  }

  // "Anything tomorrow?", "exams this week?", "is there college on Friday?"
  const span = range(text, now);
  if (span && !about) {
    const within = items.filter((it) => !it.noDate && it.due >= span.from && it.due < span.to && (!q.objects.size || fits(q, features(it.title, known))));
    const off = items.filter((it) => (!q.objects.size || q.objects.has('class') || q.objects.has('lab')) && it.status === 'off' && (it.end || it.due) >= span.from && it.due < span.to && !within.includes(it));
    const list = [...within, ...off].sort(byDue);
    if (list.length || !q.objects.size || isDayOff(text, true)) return { kind: 'range', items: list, label: list.length ? cap(span.label) : `Nothing on the list for ${span.label}.` };
  }
  if (!about && !q.objects.size) {
    if (/\b(?:due|pending|left|upcoming|next|todo|to do|deadlines?|everything|anything)\b/i.test(text)) return { kind: 'range', items: items.filter((it) => ahead(it) && it.status === 'open').sort(byDue).slice(0, 6), label: 'Coming up' };
    return { kind: 'none', items: [], label: 'Ask about one thing, such as "when is the DBMS record due?"' };
  }

  // "Fees?": every payment still ahead, with what it adds up to and what paying late costs
  if (!about && q.objects.size === 1 && q.objects.has('fee')) {
    const list = items.filter((it) => it.action === 'pay' && it.status === 'open' && ahead(it)).sort(byDue);
    const sum = (k) => list.reduce((n, it) => n + (it[k] || 0), 0), silent = list.filter((it) => !it.amount).length;
    const rs = (n) => `Rs ${n.toLocaleString('en-IN')}`;
    if (list.length) return { kind: 'fees', items: list, label: [span ? `Nothing to pay ${span.label}.` : '', sum('amount') ? `${rs(sum('amount'))} still to pay${silent ? `, and ${silent} with no amount given` : ''}.` : 'Still to pay:', sum('lateFee') ? `Paying late adds ${rs(sum('lateFee'))}.` : ''].filter(Boolean).join(' ') };
  }

  // One thing: "when is dbms assignment 3 due?"
  const scored = [], close = [];
  for (const it of items) {
    const f = features(it.title, known);
    if (q.subjects.size && !meets(q.subjects, f.subjects)) continue;
    const numbers = Object.keys(q.labels).filter((k) => k in f.labels);
    if (numbers.some((k) => q.labels[k] !== f.labels[k])) continue;
    const words = plain.filter((w) => f.words.some((x) => near(w, x)));
    if (!q.subjects.size && !q.objects.size && !words.length && !numbers.length) continue;
    if (plain.length && !words.length && !q.subjects.size) { if (q.objects.size && fits(q, f)) close.push(it); continue; }
    if (q.objects.size && !fits(q, f)) { if (q.subjects.size || words.length) close.push(it); continue; }
    let score = words.length * 2 + numbers.length * 2 + (q.subjects.size ? 3 : 0) + ([...q.objects].filter((o) => f.objects.has(o)).length * 2 || (q.objects.size ? 1 : 0));
    if (q.kind.size && f.kind.size) score += meets(q.kind, f.kind) ? 1 : -2;
    if (span && !it.noDate && it.due >= span.from && it.due < span.to) score += 1;
    if (!ahead(it)) score -= 4;
    if (it.status === 'cancelled') score -= 0.5;
    scored.push({ it, score });
  }
  scored.sort((a, b) => b.score - a.score || (ahead(a.it) ? byDue(a.it, b.it) : byDue(b.it, a.it)));
  if (scored.length) {
    const best = scored[0].score;
    const list = scored.filter((x) => x.score >= best - 1).slice(0, 5).map((x) => x.it);
    return { kind: 'one', items: list, label: list.length > 1 ? `${list.length} things fit` : '' };
  }
  return { kind: 'none', items: close.sort(byDue).filter(ahead).slice(0, 3), label: 'No date for that on this list.' };
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);
const last = (it) => it.history[it.history.length - 1].at;
const family = (o) => FAMILY[o] || o;
const fits = (q, f) => meets(q.objects, f.objects) || meets(new Set([...q.objects].map(family)), new Set([...f.objects].map(family)));

function range(text, now) {
  const today = at0(now);
  const toMonday = (8 - today.getDay()) % 7 || 7;
  if (/\bnext week\b/i.test(text)) return { from: addDays(today, toMonday), to: addDays(today, toMonday + 7), label: 'next week' };
  if (/\b(?:this week|the week|next (?:7|seven) days|coming week)\b/i.test(text)) return { from: today, to: addDays(today, 7), label: 'the next 7 days' };
  if (/\bweekend\b/i.test(text)) { const sat = addDays(today, (6 - today.getDay() + 7) % 7); return { from: sat, to: addDays(sat, 2), label: 'the weekend' }; }
  const d = findDates(text, now).find((x) => !x.asap);
  if (!d) return null;
  // Asked on a Friday, "Friday" can be today
  const date = d.kind === 'weekday' && d.alt && d.alt < d.date ? d.alt : d.date;
  return { from: at0(date), to: addDays(date, 1), label: sameDay(date, today) ? 'today' : sameDay(date, addDays(today, 1)) ? 'tomorrow' : day(date) };
}
