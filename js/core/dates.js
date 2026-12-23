// Finds dates and times in chat messages, relative to when the message was sent.
// Indian order: 18/12 is 18 December, unless a weekday next to it proves otherwise.

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY = '(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)';
const ORD = '(?:\\s?(?:st|nd|rd|th))?';
export const DAY_MS = 86400000;

// "2nd hour", "3rd years", "unit 3" are not dates.
const NOT_DATE_AFTER = /^\s*-?\s*(?:year|yr|yrs|years|sem|semester|hour|hr|hrs|period|floor|unit|place|prize|team|time|attempt|round|review|quiz|assignment|lab|test|internal|module|chapter|batch|row|bench|std|standard|grade|class|position|week|exam|project|person|one|slot|shift|question|problem|part|option|lecture|video|page|line|para|paragraph|half|set|day)\b/i;
// "Answers for the 1st and 2nd assignments"
const COUNTED = /^\s*(?:(?:,|and|&|or|to|-|–|\/)\s*\d{1,2}(?:st|nd|rd|th)?\s*)*-?\s*(?:years?|sems?|semesters?|weeks?|units?|modules?|chapters?|assignments?|assessments?|questions?|lectures?|videos?|experiments?|problems?)\b/i;
const NOT_DATE_BEFORE = /\b(?:unit|quiz|assignment|lab|cia|test|internal|round|module|chapter|sem|semester|no\.?|number|rank|week)\s*$/i;
const NEGATED = /\b(?:not|instead of|was|were|earlier|previously|originally)\s+(?:on\s+)?(?:the\s+)?$/i;
const STARTS = /\b(?:from|starts?|starting|begins?|beginning|opens|opening|commenc(?:es?|ing))\s+(?:on\s+|from\s+)?(?:the\s+)?$/i;

export const at0 = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const sameDay = (a, b) => !!a && !!b && at0(a).getTime() === at0(b).getTime();
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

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

// People mistype years ("20.09.2019" in September 2017, or last year's number every January).
// When the typed year puts the date far away and this year or next puts it just ahead, use that.
function fixYear(date, sent) {
  if (!date) return null;
  const days = (date - at0(sent)) / DAY_MS;
  if (days > -45 && days < 300) return null;
  for (const y of [sent.getFullYear(), sent.getFullYear() + 1]) {
    const d = make(y, date.getMonth(), date.getDate());
    const n = d && (d - at0(sent)) / DAY_MS;
    if (d && n >= -2 && n <= 120) return d;
  }
  return null;
}

const dowOf = (word) => DAYS.indexOf(word.slice(0, 3).toLowerCase());
// Only spaces, brackets, commas or a time may stand between a date and its weekday.
const GAP = /^[\s,()\-–.:]*(?:(?:at\s+)?\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.|noon|hrs)?[\s,()\-–.:]*)?$/i;

export function findDates(text, sent) {
  const out = [];
  const taken = [];
  const free = (a, b) => !taken.some(([x, y]) => a < y && b > x);
  const add = (m, date, kind, extra = {}) => {
    const a = m.index, b = m.index + m[0].length;
    if (!date || !free(a, b)) return null;
    const fixed = kind === 'explicit' ? fixYear(date, sent) : null;
    if (fixed) { extra = { ...extra, yearTypo: String(date.getFullYear()) }; date = fixed; }
    taken.push([a, b]);
    const before = text.slice(Math.max(0, a - 18), a);
    const d = { index: a, end: b, raw: m[0], date, kind, neg: NEGATED.test(before) || (/~\s*$/.test(before) && text[b] === '~'), from: STARTS.test(before), ...extra };
    out.push(d);
    return d;
  };
  const each = (re, fn) => { for (const m of text.matchAll(re)) fn(m); };
  const today = at0(sent);
  const month = (w) => MONTHS.indexOf(w.slice(0, 3).toLowerCase());
  // "group of 3 may submit" is not 3 May
  const modalMay = (m, word) => word === 'may' && !/(st|nd|rd|th|of)\s*may/i.test(m[0]) && /^\s+[a-z]/i.test(text.slice(m.index + m[0].length)) && !/^\s+(before|by|at|from|and|to|in|for|on)\b/i.test(text.slice(m.index + m[0].length));

  // 2027-01-08
  each(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/g, (m) => add(m, make(+m[1], +m[2] - 1, +m[3]), 'explicit'));
  // 13082017
  each(/\b(\d{2})(\d{2})(20\d{2})\b/g, (m) => add(m, make(+m[3], +m[2] - 1, +m[1]), 'explicit'));
  // "5th, 6th and 7th Jan", "28/29 April", "April 28 & 29": the earlier numbers share the month
  each(new RegExp(`\\b((?:\\d{1,2}${ORD}\\s*(?:,|and|&|to|or|-|–|\\/)\\s*)+)(?=\\d{1,2}${ORD}[\\s\\-]*(?:of\\s+)?${MON}\\b(?:[\\s,\\-]*(20\\d{2}))?)`, 'gi'), (m) => {
    for (const n of m[1].matchAll(new RegExp(`\\d{1,2}${ORD}`, 'gi'))) {
      const at = Object.assign([n[0]], { index: m.index + n.index });
      add(at, withYear(month(m[2]), parseInt(n[0], 10), m[3] && +m[3], sent), 'explicit');
    }
  });
  // 18th Dec, 5-Feb-2018, 3rd of January 2027
  each(new RegExp(`\\b(\\d{1,2})${ORD}[\\s\\-.,]*(?:of\\s+)?${MON}\\b\\.?(?:[\\s,\\-]*(20\\d{2}))?`, 'gi'), (m) => {
    if (!modalMay(m, m[2])) add(m, withYear(month(m[2]), +m[1], m[3] && +m[3], sent), 'explicit');
  });
  // Dec 18, August 7th, 2017
  each(new RegExp(`\\b${MON}\\.?[\\s\\-]*(\\d{1,2})${ORD}\\b(?![:.]\\d)(?:,?\\s*(20\\d{2}))?`, 'gi'), (m) =>
    add(m, withYear(month(m[1]), +m[2], m[3] && +m[3], sent), 'explicit'));
  // 24/12, 24/12/2026, 24-12-2026, 24.12.26 ("3-4", "5.30" and "8/10 marks" are not dates)
  const numeric = (m, a, b, y) => {
    if (a < 1 || b < 1 || a > 31 || b > 31 || (a > 12 && b > 12)) return;
    // "(1/4)" alone in brackets is a fraction, unless a day stands in front: "Friday (24/12)"
    if (!y && /\(\s*$/.test(text.slice(0, m.index)) && /^\s*\)/.test(text.slice(m.index + m[0].length)) && !/(?:day|tomorrow|tmrw|week|date|on|exam|test)\s*\(\s*$/i.test(text.slice(0, m.index))) return;
    let date = b <= 12 ? withYear(b - 1, a, y, sent) : null, swapped = false;
    const other = a <= 12 && b <= 31 ? withYear(a - 1, b, y, sent) : null;
    if (other) {
      const near = text.slice(Math.max(0, m.index - 14), m.index).match(new RegExp(`\\b${DAY}[\\s,.(]*$`, 'i')) || text.slice(m.index + m[0].length).match(new RegExp(`^[\\s,.(]*${DAY}\\b`, 'i'));
      const dow = near ? dowOf(near[1]) : -1;
      if (dow >= 0 && other.getDay() === dow && (!date || date.getDay() !== dow)) { date = other; swapped = true; }
      // "02-09-17" posted on 9 February: day-first would be seven months away, month-first is today
      const ahead = (d) => (d - today) / DAY_MS;
      if (!swapped && y && dow < 0 && (!date || ahead(date) > 120) && ahead(other) >= 0 && ahead(other) <= 30) { date = other; swapped = true; }
    }
    // "1/4" in a maths question is not 1 April
    if (!y && date && (date - today) / DAY_MS > 200) return;
    add(m, date, 'explicit', swapped ? { monthFirst: true } : {});
  };
  each(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b(?!\s*(?:am|pm|marks|points|%|questions)|\/)/gi, (m) => numeric(m, +m[1], +m[2], m[3] && +m[3]));
  each(/(?<![\d.\-])(\d{1,2})([-.])(\d{1,2})\2(\d{4}|\d{2})\b(?![.\-]?\d)/g, (m) => numeric(m, +m[1], +m[3], +m[4]));
  // "Lab exam on 21", "submit by 24", "last date 24": a bare number is a day only next to these words
  const soon = (d) => (d < sent.getDate() - 3 ? make(sent.getFullYear(), sent.getMonth() + 1, d) : make(sent.getFullYear(), sent.getMonth(), d));
  if (/\b(?:exams?|tests?|quiz|labs?|viva|reviews?|class|submi\w*|records?|assignments?|reports?|last date|due|deadline|internals?|batch|holiday|fees?|forms?|demo|seminar)\b/i.test(text)) {
    each(/\b(on|by|before|till|last date|due date|due|deadline)(\s*(?:is|on|:|-)?\s*)(\d{1,2})(?=\s*(?:$|[,.;!)\n]|and\b|&))(?![.:]\d)/gi, (m) => {
      const n = +m[3];
      if (n < 1 || n > 31 || (/^(?:by|before|till)$/i.test(m[1]) && n < 13) || /\b(?:marks?|page|chapter|unit|questions?|q|slide|score[ds]?|out)\s*$/i.test(text.slice(0, m.index))) return;
      add(Object.assign([m[3]], { index: m.index + m[0].length - m[3].length }), soon(n), 'day');
    });
  }
  // "on 28th": this month, or next month if that day has passed
  each(/\b(\d{1,2})(?:st|nd|rd|th)\b/gi, (m) => {
    if (NOT_DATE_AFTER.test(text.slice(m.index + m[0].length)) || COUNTED.test(text.slice(m.index + m[0].length)) || NOT_DATE_BEFORE.test(text.slice(0, m.index))) return;
    const d = +m[1];
    // "2nd Saturday" is the second Saturday of the month, unless the 2nd happens to be one
    const nth = d <= 5 && new RegExp(`^\\s+${DAY}\\b`, 'i').exec(text.slice(m.index + m[0].length));
    if (nth) {
      const dow = dowOf(nth[1]);
      const find = (y, mo) => { const first = new Date(y, mo, 1); return make(first.getFullYear(), first.getMonth(), 1 + ((dow - first.getDay() + 7) % 7) + (d - 1) * 7); };
      if (make(sent.getFullYear(), sent.getMonth(), d)?.getDay() !== dow && make(sent.getFullYear(), sent.getMonth() + 1, d)?.getDay() !== dow) {
        const here = find(sent.getFullYear(), sent.getMonth());
        const whole = Object.assign([m[0] + nth[0]], { index: m.index });
        add(whole, here && here >= today ? here : find(sent.getFullYear(), sent.getMonth() + 1), 'day');
        return;
      }
    }
    add(m, soon(d), 'day');
  });
  each(/\b(?:end of (?:this|the) month|month[- ]end)\b/gi, (m) => add(m, new Date(sent.getFullYear(), sent.getMonth() + 1, 0), 'relative'));
  // "by this weekend" runs to Sunday; something that happens "this weekend" may already be on Saturday
  each(/\b(?:this\s+|the\s+)?week ?end\b/gi, (m) => {
    const sat = addDays(today, (6 - sent.getDay() + 7) % 7);
    if (/\b(?:by|before|till|until|within)\s+$/i.test(text.slice(0, m.index))) add(m, sent.getDay() === 0 ? today : addDays(sat, 1), 'relative');
    else add(m, sat, 'relative', { ambiguous: true, alt: addDays(sat, 1) });
  });
  each(/\bday after (?:tomorrow|tmrw|tmr|tomo)\b/gi, (m) => add(m, addDays(today, 2), 'relative'));
  each(/\b(today|2day|tdy|tonight|tonite|tomorrow|tmrw|tmr|tml|tomo|2moro|2mrw|2morrow|tmorrow|tommorow|tommorrow|tomorow)\b/gi, (m) =>
    add(m, addDays(today, /^(to|2|t)d|^toni/i.test(m[1]) ? 0 : 1), 'relative', { today: /^(to|2|t)d|^toni/i.test(m[1]) }));
  each(/\b(?:asap|as soon as possible|at the earliest|immediately|right away)\b/gi, (m) => add(m, today, 'relative', { asap: true }));
  each(/\b(?:in|within|in the next)\s+(\d{1,2}|two|three|four|five)\s+days?\b/gi, (m) =>
    add(m, addDays(today, +m[1] || { two: 2, three: 3, four: 4, five: 5 }[m[1].toLowerCase()]), 'relative'));

  each(new RegExp(`\\b(?:(this|next|coming)\\s+)?${DAY}\\b`, 'gi'), (m) => {
    const a = m.index, b = a + m[0].length, dow = dowOf(m[2]);
    if (/\b(?:every|each|alternate)\s+$/i.test(text.slice(0, a))) return; // "every Monday" is a habit, not a day
    // "Monday 21 Dec", "Sep 26th, 5pm (Tuesday)": the weekday belongs to the date beside it.
    const beside = out.find((d) => (d.kind === 'explicit' || d.kind === 'day') && (d.end <= a ? GAP.test(text.slice(d.end, a)) : b <= d.index && GAP.test(text.slice(b, d.index))));
    if (beside) {
      taken.push([a, b]);
      if (beside.date.getDay() === dow) return;
      if (beside.kind === 'day') { // "Monday 4th" can only mean the month where the 4th is a Monday
        const next = make(beside.date.getFullYear(), beside.date.getMonth() + 1, beside.date.getDate());
        if (next && next.getDay() === dow) { beside.date = next; return; }
      }
      beside.mismatch = DAY_NAMES[dow];
      return;
    }
    let diff = (dow - sent.getDay() + 7) % 7;
    const next = /^next$/i.test(m[1] || '');
    let alt = null;
    if (diff === 0) { diff = 7; if (!next) alt = today; }
    // Nobody calls tomorrow "next Monday", so that means the week after.
    else if (next && diff === 1) { diff = 8; alt = addDays(today, 1); }
    // Otherwise "next Friday" can mean either one. Show the earlier: being early is safer than being late.
    else if (next) alt = addDays(today, diff + 7);
    add(m, addDays(today, diff), 'weekday', { ambiguous: !!alt, alt });
  });
  out.sort((x, y) => x.index - y.index);
  // "tomorrow (22.02.2017)", posted on 28 Feb: the number was copied from an old notice, so "tomorrow" is right.
  out.forEach((d, k) => {
    const n = out[k + 1];
    if (!n || d.kind !== 'relative' || n.kind !== 'explicit' || sameDay(d.date, n.date) || !/^\s*(?:\(|,|-|–|i\.?e\.?,?)\s*$/i.test(text.slice(d.end, n.index))) return;
    if (n.date < today) { n.neg = true; d.clash = n.raw; d.end = n.end; } else { d.neg = true; n.clash = d.raw; n.ambiguous = true; n.alt = d.date; }
  });
  // "Fill this before EOD" with no other day means today
  const eod = !out.length && /\b(?:by|before|till|until)\s+(?:the\s+)?(?=(?:eod|end of (?:the )?day|midnight)\b)/i.exec(text);
  if (eod) out.push({ index: eod.index + eod[0].length, end: eod.index + eod[0].length, raw: '', date: today, kind: 'relative', neg: false, from: false, today: true });
  return out;
}

// ---------- times ----------
const MONTH_BEFORE = /\b(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\.?\s*$/i;
const NUMBERED = /\b(?:quiz|assignment|lab|test|review|exam|internal|unit|module|part|phase|round|experiment|ex|cia|cat|batch|section|sem|semester|year|room|hall|slot|day|week|set|team)\s*(?:no\.?\s*|#)?$/i;
export function findTimes(text) {
  const out = [];
  const free = (a, b) => !out.some((x) => a < x.end && b > x.index);
  const add = (m, h, mi, extra) => {
    const b = m.index + m[0].length;
    if (h < 24 && mi < 60 && free(m.index, b)) out.push({ h, m: mi, raw: m[0], index: m.index, end: b, ...extra });
  };
  // "4-5 pm", "11.30 to 12.30 pm", "10-4 pm": only the end says am or pm, so the start is worked out from it.
  for (const m of text.matchAll(/\b(\d{1,2})(?:[:.](\d{2}))?(\s*)(-|–|—|to|till|until)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(?:(a)\.?\s?m\b\.?|(p)\.?\s?m\b\.?|noon\b)/gi)) {
    const before = text.slice(0, m.index), h1 = +m[1], h2 = +m[5], m1 = +(m[2] || 0), m2 = +(m[6] || 0);
    // "28/12 - 4 pm", "Dec 28 - 4 pm" and "quiz 2 - 4 pm" hold one time, not two
    if (/[\d/.:-]$/.test(before) || MONTH_BEFORE.test(before) || (NUMBERED.test(before) && (m[3] || /^t/i.test(m[4])))) continue;
    if (h1 < 1 || h1 > 12 || h2 < 1 || h2 > 12 || m1 % 5 || m2 > 59) continue;
    const end = (h2 % 12) + (m[7] && h2 < 12 ? 0 : 12); // "11-12 am" ends at noon
    const start = [(h1 % 12) + 12, h1 % 12].find((h) => h * 60 + m1 < end * 60 + m2 && (h >= 12 || end - h <= 12));
    if (start === undefined) continue;
    const first = /^\d+(?:[:.]\d{2})?/.exec(m[0])[0], last = /\d+(?:[:.]\d{2})?\s*[a-z.\s]+$/i.exec(m[0]);
    add(Object.assign([first], { index: m.index }), start, m1);
    add(Object.assign([last[0]], { index: m.index + last.index }), end, m2);
  }
  for (const m of text.matchAll(/\b(\d{1,2})(?:[:.]\s?(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)(?![a-z])/gi)) {
    if (+m[1] >= 1 && +m[1] <= 12) add(m, (+m[1] % 12) + (/^p/i.test(m[3]) ? 12 : 0), +(m[2] || 0));
  }
  for (const m of text.matchAll(/\b([01]?\d|2[0-4])[.:]\s?([0-5]\d)(?::\d{2})?\s*(?:hrs?|hours|ist)\b/gi)) add(m, +m[1], +m[2]);
  for (const m of text.matchAll(/\b([01]\d|2[0-3])([0-5]\d)\s*hrs?\b/gi)) add(m, +m[1], +m[2]);
  // "4:00" with no am or pm is an afternoon in college life. "04:00" is the 24-hour clock.
  for (const m of text.matchAll(/\b([01]?\d|2[0-3]):\s?([0-5]\d)\b/g)) { const late = /^[1-7]$/.test(m[1]); add(m, +m[1] + (late ? 12 : 0), +m[2], late ? { assumed: true } : {}); }
  // "5 o'clock" with no am or pm: 1 to 7 is taken as evening, 8 to 11 as morning.
  for (const m of text.matchAll(/\b(\d{1,2})\s*o'?\s?clock\b/gi)) if (+m[1] >= 1 && +m[1] <= 12) add(m, +m[1] < 8 ? +m[1] + 12 : +m[1], 0, { assumed: true });
  // "class at 2 today", "resume by 5 today", "report at 8": no am or pm either
  for (const m of text.matchAll(/\b(at|by|before|till|until)\s+(\d{1,2})(?=\s*(?:$|[,.;!)]|sharp\b|(?:today|tomorrow|tmrw|tmr|tonight|on|in the (?:morning|afternoon|evening)|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b))(?![.:]\d)/gi)) {
    const h = +m[2], near = /^\s*(?:today|tomorrow|tmrw|tmr|tonight|in the|(?:mon|tues|wednes|thurs|fri|satur|sun)day)/i.test(text.slice(m.index + m[0].length));
    if (h < 1 || h > 12 || (!/^at$/i.test(m[1]) && !near)) continue;
    const late = /^\s*(?:sharp\s+)?(?:tonight|in the (?:afternoon|evening))/i.test(text.slice(m.index + m[0].length)) || h < 8;
    add(Object.assign([m[2]], { index: m.index + m[0].length - m[2].length }), h === 12 ? 12 : late ? h + 12 : h, 0, { assumed: true });
  }
  for (const m of text.matchAll(/\b(?:12\s*)?(noon|midday)\b(?!\s*session)/gi)) add(m, 12, 0);
  for (const m of text.matchAll(/\b(midnight|eod|end of (?:the )?day)\b/gi)) add(m, 23, 59);
  return out.sort((a, b) => a.index - b.index);
}

export function findTime(text) {
  if (/\bsame time\b/i.test(text)) return { same: true };
  return findTimes(text)[0] || null;
}

// "extended by a week", "postponed by 2 days", "by one hour": how far a date moves.
export function findShift(text) {
  const m = /\bby\s+(?:another\s+)?(\d{1,3}|a|an|one|two|three|four|five|half an)\s*(?:more\s+)?(days?|weeks?|hours?|hrs?|minutes?|mins?)\b/i.exec(text);
  if (!m) return null;
  const n = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, 'half an': 0.5 }[m[1].toLowerCase()] ?? +m[1];
  const unit = m[2][0].toLowerCase();
  const minutes = unit === 'd' ? n * 1440 : unit === 'w' ? n * 10080 : unit === 'h' ? n * 60 : n;
  return { minutes, raw: m[0], index: m.index, end: m.index + m[0].length };
}
