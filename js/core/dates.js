// Finds dates and times in chat messages, relative to when the message was sent.
// Indian order: 18/12 is 18 December.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY = '(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)';
const ORD = '(?:st|nd|rd|th)?';
const DAY_MS = 86400000;

// "2nd hour", "3rd years", "unit 3" are not dates.
const NOT_DATE_AFTER = /^\s*-?\s*(?:year|yr|yrs|years|sem|semester|hour|hr|hrs|period|floor|unit|place|prize|team|time|attempt|round|review|quiz|assignment|lab|test|internal|module|chapter|batch|row|bench|std|standard|grade|class|position|week)\b/i;
const NOT_DATE_BEFORE = /\b(?:unit|quiz|assignment|lab|cia|test|internal|round|module|chapter|sem|semester|no\.?|number|rank|week)\s*$/i;
const NEGATED = /\b(?:not|instead of|from|was|earlier)\s+(?:on\s+)?(?:the\s+)?$/i;

const at0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function make(y, m, d) {
  const dt = new Date(y, m, d);
  return dt.getMonth() === ((m % 12) + 12) % 12 && dt.getDate() === d ? dt : null;
}

// A date with no year means the next one, unless it is less than 60 days ago.
function withYear(m, d, y, sent) {
  if (y) return make(y < 100 ? 2000 + y : y, m, d);
  let dt = make(sent.getFullYear(), m, d);
  if (dt && dt < addDays(at0(sent), -60)) dt = make(sent.getFullYear() + 1, m, d);
  return dt;
}

export function findDates(text, sent) {
  const out = [];
  const taken = [];
  const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
  const add = (m, date, kind, extra = {}) => {
    const a = m.index, b = m.index + m[0].length;
    if (!date || !free(a, b)) return;
    taken.push([a, b]);
    out.push({ index: a, end: b, raw: m[0], date, kind, neg: NEGATED.test(text.slice(Math.max(0, a - 16), a)), ...extra });
  };
  const each = (re, fn) => { for (const m of text.matchAll(re)) fn(m); };
  const today = at0(sent);

  each(new RegExp(`\\b(\\d{1,2})${ORD}\\s*(?:of\\s+)?${MON}\\b\\.?(?:,?\\s*(20\\d{2}))?`, 'gi'), (m) =>
    add(m, withYear(MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), +m[1], m[3] && +m[3], sent), 'explicit'));
  each(new RegExp(`\\b${MON}\\.?\\s+(\\d{1,2})${ORD}\\b(?:,?\\s*(20\\d{2}))?`, 'gi'), (m) =>
    add(m, withYear(MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), +m[2], m[3] && +m[3], sent), 'explicit'));
  // 24/12, 24/12/2026, 24-12-2026, 24.12.26 ("3-4" and "5.30" alone are not dates)
  each(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b(?!\s*(?:am|pm))/gi, (m) =>
    add(m, withYear(+m[2] - 1, +m[1], m[3] && +m[3], sent), 'explicit'));
  each(/\b(\d{1,2})[-.](\d{1,2})[-.](\d{2,4})\b/g, (m) => add(m, withYear(+m[2] - 1, +m[1], +m[3], sent), 'explicit'));
  // "on 28th": this month, or next month if that day has passed
  each(/\b(\d{1,2})(st|nd|rd|th)\b/gi, (m) => {
    if (NOT_DATE_AFTER.test(text.slice(m.index + m[0].length)) || NOT_DATE_BEFORE.test(text.slice(0, m.index))) return;
    const d = +m[1];
    const dt = d < sent.getDate() - 3 ? make(sent.getFullYear(), sent.getMonth() + 1, d) : make(sent.getFullYear(), sent.getMonth(), d);
    add(m, dt, 'day');
  });
  each(/\bday after (?:tomorrow|tmrw|tmr|tomo)\b/gi, (m) => add(m, addDays(today, 2), 'relative'));
  each(/\b(today|tonight|tomorrow|tmrw|tmr|tomo|2moro|tmorrow|tommorow|tomorow)\b/gi, (m) =>
    add(m, addDays(today, /^to(day|night)$/i.test(m[1]) ? 0 : 1), 'relative'));
  each(/\bin (\d{1,2}) days?\b/gi, (m) => add(m, addDays(today, +m[1]), 'relative'));
  each(new RegExp(`\\b(?:(this|next|coming)\\s+)?${DAY}\\b`, 'gi'), (m) => {
    const dow = DAYS.indexOf(m[2].slice(0, 3).toLowerCase());
    let diff = (dow - sent.getDay() + 7) % 7;
    let ambiguous = false, alt = null;
    if (diff === 0) { diff = 7; ambiguous = true; alt = today; }
    if (m[1] && m[1].toLowerCase() === 'next') { ambiguous = true; alt = addDays(today, diff + 7); }
    add(m, addDays(today, diff), 'weekday', { ambiguous, alt });
  });
  return out.sort((a, b) => a.index - b.index);
}

export function findTime(text) {
  if (/\bsame time\b/i.test(text)) return { same: true };
  let m = /\b(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)(?![a-z])/i.exec(text);
  if (m && +m[1] >= 1 && +m[1] <= 12) {
    const pm = /^p/i.test(m[3]);
    return { h: (+m[1] % 12) + (pm ? 12 : 0), m: +(m[2] || 0), raw: m[0], index: m.index };
  }
  m = /\b([01]?\d|2[0-3]):([0-5]\d)\b/.exec(text);
  if (m) return { h: +m[1], m: +m[2], raw: m[0], index: m.index };
  m = /\b(noon|midday)\b/i.exec(text);
  if (m) return { h: 12, m: 0, raw: m[0], index: m.index };
  m = /\b(midnight|eod|end of (?:the )?day)\b/i.exec(text);
  if (m) return { h: 23, m: 59, raw: m[0], index: m.index };
  return null;
}

export const sameDay = (a, b) => a && b && at0(a).getTime() === at0(b).getTime();
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export { at0, addDays, DAY_MS };
