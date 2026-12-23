// Gives each item a short name, such as "DBMS assignment 3" or "Exam fee",
// instead of repeating the whole message.
import { OBJECTS, objectKey, cutAudience } from './words.js';

// Words that end the name when walking left or right from "assignment", "exam", "fee" ...
const BREAK = new Set(('the a an and or to of for in on at by is are be was were will must should shall all please pls your you our my this that these those ' +
  'submit submitted submitting submission upload pay paying paid payment bring fill filling register registering complete completing attend attending write get take taking ' +
  'have has had been need needs do does did not no only from with into before after till until about regarding here find download now today tomorrow tonight yesterday ' +
  'last date due deadline reminder note important urgent kindly hurry new hence extension extention extending extended streaming live correction change changed postponed cancelled moved each every team ' +
  'guys everyone students student hello hi dear good morning sir maam also if when who what which can may there it its as per so but yes ok okay want ' +
  'bro da dude macha machan maccha yaar bhai dei di anna akka page pages ' +
  'told said says asked announced informed ka ki ke ' +
  'available released posted uploaded live open opens closes closed closing scheduled held conducted conduct').split(' '));
const OBJECT_WORD = new RegExp(Object.values(OBJECTS).map(([re]) => re.source).join('|') + '|\\b(link|details|copy|day|drive|pass|card|ticket|time ?table|submission|topics?|round|photos?)\\b', 'i');
const NOT_ALONE = /^(link|details|copy|day|submission|topics?|round|photos?)$/i; // "round" ends a name, but does not make one
const NUMBER = /^(\d{1,2}|[ivx]{1,4}|\d(st|nd|rd|th))$/i;

export function tidy(s) {
  return s.replace(/https?:\s*\/\/\s*\S+|www\.\S+/gi, ' ').replace(/(?:\+?\d[\d\s-]{8,}\d)/g, ' ').replace(/[*_~`]+/g, '')
    .replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F\u200D]/gu, ' ').replace(/\s{2,}/g, ' ').trim();
}

export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const clip = (s, n = 64) => (s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s);

// Cuts dates and times out of a sentence, with the "on" or "by" in front of them.
export function withoutDates(sentence, spans) {
  let t = sentence;
  for (const s of [...spans].sort((a, b) => b.index - a.index)) {
    t = t.slice(0, s.index).replace(/\b(?:due on|is on|on|by|before|till|until|up ?to|at|from|is|within|this|next)\s*:?\s*$/i, '') + ' § ' + t.slice(s.end ?? s.index + s.raw.length).replace(/^['’]s\b/, '');
  }
  return t;
}

// "Bring your ID card and hall ticket for the model exam" -> "ID card and hall ticket (model exam)"
function bringName(t) {
  const m = /\b(?:bring|carry|wear)\s+(?:along\s+)?(?:your\s+|the\s+|a\s+|an\s+)*([^.!?\n]+)/i.exec(t.replace(/§/g, ' ').replace(/ {2,}/g, ' '));
  if (!m) return null;
  const [things, why] = m[1].split(/\s+(?:for|to|on|in|when|because)\s+/i);
  const event = why && /^(?:the\s+|your\s+|our\s+)*([\w\s-]{3,32}?)(?=\s*(?:,|$|\b(?:on|at|from|is|as)\b))/i.exec(why);
  const what = things.replace(/\s*,?\s*(?:it'?s|its|as|also)\b.*$/i, '').replace(/\b(?:tomorrow|tmrw|today)\b/gi, '').replace(/[\s,;:-]+$/, '').trim();
  return what.length > 1 ? cap(clip(what, 48)) + (event && OBJECT_WORD.test(event[1]) ? ` (${event[1].trim()})` : '') : null;
}

// "Library books to be returned" -> "Return library books", "Students are informed to complete the course" -> "Complete the course"
const LEAD_IN = /^(?:[\W_]|(?:all(?: the)?|dear|students?|everyone|guys|kindly|please|pls|note that|are|is|hereby|have been|informed|requested|asked|instructed|advised|reminded|required|should|must|need|have|has|mam|maam|ma'?am|sir|to|reminder|also|so|and|then|make sure|don'?t forget|remember|you|submit|upload)\b)+/i;
const DONE = { returned: 'Return', collected: 'Collect', completed: 'Complete', finalised: 'Finalise', finalized: 'Finalise', mailed: 'Mail', emailed: 'Email', sent: 'Send', renewed: 'Renew', signed: 'Sign', updated: 'Update', verified: 'Verify', downloaded: 'Download', vacated: 'Vacate', given: 'Give', filled: 'Fill', shared: 'Share', printed: 'Print', cleared: 'Clear', chosen: 'Choose', selected: 'Select', booked: 'Book', submitted: '', uploaded: '', handed: '', paid: '' };
export function taskName(name) {
  const m = /^(.+?)\s+(?:(?:has|have|is|are|should|must|needs?)\s+)?(?:to\s+)?be\s+(\w+)\b\s*(.*)$/i.exec(name);
  if (m && m[2].toLowerCase() in DONE) {
    const verb = DONE[m[2].toLowerCase()], thing = m[1].replace(LEAD_IN, '') || m[1];
    return cap(verb ? `${verb} ${/^[A-Z][a-z]/.test(thing) ? thing[0].toLowerCase() + thing.slice(1) : thing}${m[3] ? ` ${m[3]}` : ''}` : thing);
  }
  return cap(name.replace(LEAD_IN, '') || name);
}

export function nameOf(sentence, spans, { action = '', objects = null } = {}) {
  const t = tidy(withoutDates(sentence, spans));
  if (action === 'bring') { const b = bringName(t); if (b) return { name: b, full: true, head: null }; }
  const parts = cutAudience(t).split(/[.:;!?()\[\]|–—\n§]|\s-\s|-\s+(?!\d)|\s\/\s*|\/\s|,\s/);
  let best = null;
  for (const part of parts) {
    const extra = /\b(?:will|shall) be (?:given|provided|issued|distributed|awarded|served)\b/i.test(part) ? 3 : 0; // "certificates will be given"
    const words = part.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/^[^\w\u0900-\u0dff]+|[^\w\u0900-\u0dff]+$/g, '')).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      const pair = i > 0 && !objectKey(words[i - 1]) && objectKey(`${words[i - 1]} ${words[i]}`); // "placement talk" is one thing, "talk" is not
      if (!pair && (!OBJECT_WORD.test(words[i]) || NOT_ALONE.test(words[i]))) continue;
      if (/^sessions?$/i.test(words[i]) && objects && !objects.has('session')) continue; // "the test runs in two sessions"
      let a = i, b = i;
      while (a > 0 && i - a < 5) {
        const w = words[a - 1];
        const joins = /^(and|&)$/i.test(w) && a > 1 && /^[A-Z]/.test(words[a - 2]) && /^[A-Z]/.test(words[a]);
        const whole = /^(?:live sessions?|no dues?|no objection|last working)$/i.test(`${w} ${words[a]}`);
        if (!joins && BREAK.has(w.toLowerCase()) && !whole) break;
        a--;
      }
      while (b < words.length - 1 && (NUMBER.test(words[b + 1]) || OBJECT_WORD.test(words[b + 1]))) b++;
      let picked = words.slice(a, b + 1);
      // "Lab exam for Microprocessors", "last date for exam registration"
      if (/^for$/i.test(words[b + 1] || '')) {
        const rest = [];
        for (let k = b + 2; k < words.length && rest.length < 5; k++) {
          if (/^(the|a|an|your|our)$/i.test(words[k]) && !rest.length) continue;
          if (BREAK.has(words[k].toLowerCase()) || /^(everyone|all|this)$/i.test(words[k])) break;
          rest.push(words[k]);
        }
        if (rest.length && !/^(?:(?:\w+ )?(?:week|unit)|course)\b/i.test(rest.join(' '))) picked = [...picked, 'for', ...rest];
      }
      while (picked.length > 1 && /^(and|&|\d+)$/i.test(picked[0])) picked.shift();
      const name = picked.join(' ');
      // The last noun before "for" says what kind of thing it is: "exam fee" is a fee.
      const core = words.slice(a, b + 1);
      const head = core.reduceRight((found, w, k) => found || objectKey(w) || (k ? objectKey(`${core[k - 1]} ${w}`) : null), null);
      const score = picked.length + (action && head && OBJECTS[head][1] === action ? 4 : 0) /* you submit an assignment, not a lecture */ + (/\d/.test(name) ? 1 : 0) - (picked.length > 7 ? 3 : 0) - extra;
      if (!best || score > best.score) best = { name, score, words: picked.length, head };
      i = b;
    }
  }
  if (best) return { name: cap(clip(best.name)), full: best.words > 1, head: best.head };
  // No known object: fall back to the sentence itself.
  let rest = t.replace(/§/g, ' ').replace(/^(?:good morning(?: all)?|dear (?:all|students?|candidates?)|guys|hi(?: all)?|hello(?: all)?|all|reminder|imp(?:ortant)?|pls|please|note)\s*[:,.!-]*\s*/i, '');
  rest = rest.replace(/\s+([,.])/g, '$1').replace(/\b(?:by|on|before|till|at|is|due|deadline|the)\s*([,.]|$)/gi, '$1').replace(/[\s,.:;-]+$/, '').replace(/\s{2,}/g, ' ').trim();
  return { name: rest ? cap(clip(rest)) : '', full: false, head: null, bare: true };
}
