// Turns items into plain sentences. Used by the list, the ask box, the calendar and the copied messages.
import { at0, DAY_MS } from './dates.js';

export const VERB = { submit: 'Submit', pay: 'Pay', register: 'Register', bring: 'Bring', attend: 'Be there', do: 'To do', off: 'No college' };
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const day = (d) => `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const clock = (d) => (d.getHours() === 23 && d.getMinutes() === 59 ? 'midnight' : `${d.getHours() % 12 || 12}${d.getMinutes() ? `:${String(d.getMinutes()).padStart(2, '0')}` : ''} ${d.getHours() < 12 ? 'am' : 'pm'}`);
export const when = (d, hasTime) => day(d) + (hasTime ? `, ${clock(d)}` : '');
export const daysAway = (d, now) => Math.round((at0(d) - at0(now)) / DAY_MS);

export function away(d, now) {
  const n = daysAway(d, now);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

const YEAR = ['', '1st', '2nd', '3rd', '4th'];
const list = (x) => [].concat(x);
const and = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]);
export function forWhom(a = {}) {
  const out = [];
  if (a.dept) out.push(list(a.dept).join(', '));
  if (a.year) out.push(`${and(list(a.year).map((y) => YEAR[y] || y))} years`);
  if (a.section) out.push(`section ${and(list(a.section))}`);
  if (a.batch) out.push(`batch ${and(list(a.batch))}`);
  if (a.stay) out.push(a.stay === 'hostel' ? 'hostellers' : 'day scholars');
  return out.join(', ');
}

// One line for each change, oldest first: "Moved from Fri 18 Dec to Mon 21 Dec by Priya (CR) on Wed 16 Dec."
export function trail(it) {
  return it.history.map((h) => {
    const by = h.by ? ` by ${h.by}` : '';
    const on = h.at ? ` on ${day(h.at)}` : '';
    if (h.kind === 'cancelled') return `Cancelled${by}${on}.`;
    if (h.kind === 'waiting') return `Postponed${by}${on}. No new date yet.`;
    if (h.kind === 'undone') return `The change was taken back${by}${on}.`;
    if (h.kind === 'place') return `Place changed to ${h.place}${by}${on}.`;
    if (!h.from) return `Changed to ${h.to ? day(h.to) : 'a new date'}${by}${on}. The first date was not in this chat.`;
    const sameDay = h.to && at0(h.from).getTime() === at0(h.to).getTime();
    return sameDay ? `Time changed to ${clock(h.to)}${by}${on}.` : `Moved from ${day(h.from)} to ${day(h.to)}${by}${on}.`;
  });
}

const isEvent = (it) => it.action === 'attend';
const low = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const be = (title, past) => (/\b(?:exams|fees|dues|forms|records|classes|reviews|certificates|reports|assignments|labs|projects|tests|submissions)$/i.test(title.split(' for ')[0]) ? (past ? 'were' : 'are') : past ? 'was' : 'is');
export const firstDate = (it) => it.history.find((h) => h.from && h.kind !== 'place')?.from || null;

// "DBMS assignment 3 is due Mon 21 Dec, 5 pm. It was Fri 18 Dec before."
export function sentence(it, now, { short = false } = {}) {
  const t = it.title;
  if (it.status === 'off') return `No college on ${day(it.due)}.`;
  const last = it.history[it.history.length - 1];
  const who = !short && last?.by ? `${last.by} said so on ${day(last.at)}.` : '';
  if (it.status === 'cancelled') return [`${t}${it.noDate ? '' : ` (${day(it.due)})`} is cancelled.`, who].filter(Boolean).join(' ');
  if (it.status === 'moved') return [`${t} is postponed. No new date has been given${it.noDate ? '' : `; it was ${day(it.due)}`}.`, who].filter(Boolean).join(' ');
  const past = now && it.due < at0(now);
  const what = it.action === 'bring' ? `Bring ${low(t)}: ${when(it.due, it.hasTime)}.` : `${t} ${be(t, past)} ${isEvent(it) ? 'on' : it.action === 'register' ? 'open till' : 'due'} ${when(it.due, it.hasTime)}.`;
  const from = firstDate(it);
  const moved = from && at0(from).getTime() !== at0(it.due).getTime() ? `It was ${day(from)} before${!short && last?.by ? `; ${last.by} changed it on ${day(last.at)}` : ''}.` : '';
  const more = [it.place ? `Place: ${it.place}.` : '', it.amount ? `Rs ${it.amount}${it.lateFee ? `, late fee Rs ${it.lateFee}` : ''}.` : ''].filter(Boolean).join(' ');
  return [what, moved, more].filter(Boolean).join(' ');
}

// A message to paste into the group.
export function groupMessage(items, { now, name, link } = {}) {
  const lines = items.map((it) => {
    if (it.status === 'off') return `• ${day(it.due)}: no college`;
    if (it.status === 'cancelled') return `• ~${it.title}~ cancelled${it.noDate ? '' : ` (${day(it.due)})`}`;
    if (it.status === 'moved') return `• ${it.title}: postponed, no new date yet`;
    const from = firstDate(it);
    const who = forWhom(it.audience);
    return `• *${when(it.due, it.hasTime)}*: ${it.action === 'attend' || it.action === 'do' ? '' : `${VERB[it.action].toLowerCase()} `}${it.title}${from && at0(from).getTime() !== at0(it.due).getTime() ? ` (was ${day(from)})` : ''}${who ? ` [${who}]` : ''}`;
  });
  return [`*${name || 'Our class'}: what is due* (as of ${day(now)})`, ...lines, link ? `Everything, with your calendar: ${link}` : '', 'Tell me if anything is wrong.'].filter(Boolean).join('\n');
}
