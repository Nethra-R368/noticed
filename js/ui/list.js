// Draws the list as a timetable: the day on the left, what is due that day on the right.
import { esc, plural } from './dom.js';
import { appliesTo } from '../core/read.js';
import { at0, dayKey } from '../core/dates.js';
import { VERB, day, clock, away, daysAway, forWhom, firstDate, when, offName, rupees } from '../core/say.js';

const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5.500 5.500L20 6.500" fill="none" stroke="currentColor" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Links inside a message stay links, but only plain web addresses, and the page never opens one by itself.
const withLinks = (text) => esc(text).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${u}</a>`);

export const isAhead = (it, now) => (it.noDate ? now - it.at < 21 * 86400000 : (it.end || it.due) >= at0(now));

// Everything a careful friend would point out about one item
export function doubts(it, { now, me, maker }) {
  const out = [];
  const fits = appliesTo(it, me), whom = forWhom(it.audience);
  if (whom && fits === 'no') out.push(`This is for ${whom}.`);
  if (it.alt && it.ambiguous) out.push(maker && it.dateWords ? `“${it.dateWords}” could also mean ${day(it.alt)}.` : `This could also mean ${day(it.alt)}.`);
  if (it.mismatch) out.push(typeof it.mismatch === 'string' ? `The message says ${it.mismatch}, but ${day(it.due)} is not a ${it.mismatch}.` : 'The day and the date in the message do not match.');
  if (it.yearTypo) out.push(`The message says ${it.yearTypo}. Read as ${it.due.getFullYear()}.`);
  if (it.assumedTime) out.push('The message did not say am or pm.');
  if (it.holiday && it.status === 'open') out.push('The group says there is no college that day.');
  if (it.doubt) {
    const by = maker && it.doubt.by ? it.doubt.by : 'Someone';
    out.push(it.doubt.cancelled ? `${by} said this is cancelled. The class rep has not said so.` : it.doubt.date ? `${by} later gave another date, ${day(it.doubt.date)}.` : `${by} said this is postponed. The class rep has not said so.`);
  }
  if (it.unsure || it.history.some((h) => h.unsure)) out.push('The message that changed this did not name it. Check that it means this one.');
  if (maker && it.maybe) out.push(`${it.maybe.by} may have changed this: “${it.maybe.quote.slice(0, 120)}”`);
  if (!it.official && it.status !== 'off') out.push('A classmate said this. The class rep and staff have not.');
  return out;
}

// The choices that matter for this list: only the batches, sections and so on that some line is meant for
const YEAR = ['', '1st', '2nd', '3rd', '4th', '5th'];
const CHOICE = {
  year: [(v) => `${YEAR[v] || v} year`, 'Another year'], dept: [(v) => v, 'Another department'], section: [(v) => `Section ${v}`, 'Another section'], batch: [(v) => `Batch ${v}`, 'Another batch'],
  stay: [(v) => (v === 'hostel' ? 'Hostel' : 'Day scholar')],
};
export function choices(items, { now, me }) {
  const out = [];
  for (const [k, [name, other]] of Object.entries(CHOICE)) {
    const found = new Set(items.filter((it) => isAhead(it, now)).flatMap((it) => it.audience?.[k] ?? []).map(String));
    if (!found.size) continue;
    if (k === 'stay') { found.add('hostel'); found.add('day'); } else if (me[k] && me[k] !== '-') found.add(String(me[k]));
    for (const v of k === 'stay' ? ['hostel', 'day'] : [...found].sort()) out.push({ key: k, value: v, label: name(v) });
    if (other) out.push({ key: k, value: '-', label: other });
  }
  return out;
}

const mark = (text, kind = '') => `<span class="hl ${kind}">${text}</span>`;
const line = (kind, html) => `<span class="${kind}">${html}</span>`;
const money = (n) => rupees(n).replace(' ', '\u00a0');

function moved(it, maker) {
  const last = it.history[it.history.length - 1];
  if (!last) return '';
  const who = maker && last.by ? `${esc(last.by)}, ${day(last.at)}` : last.at ? `${['cancelled', 'waiting'].includes(last.kind) ? '' : 'changed '}on ${day(last.at)}` : '';
  const tail = who ? ` <span class="soft">${who}</span>` : '';
  if (it.status === 'cancelled') return line('moved', mark('Cancelled', 'pink') + tail);
  if (it.status === 'moved') return line('moved', mark('Postponed, no new date yet', 'pink') + tail);
  if (last.kind === 'undone') return line('moved', `${mark('Back to this date', 'pink')} The change was taken back.${tail}`);
  const from = firstDate(it);
  const times = it.history.filter((h) => h.kind === 'changed' && h.from).length;
  if (from && at0(from).getTime() !== at0(it.due).getTime()) return line('moved', `<s>${day(from)}</s> ${mark(when(it.due, false), 'pink')}${times > 1 ? ` moved ${times} times;` : ''}${tail}`);
  if (last.kind === 'place') return line('moved', mark(`Now in ${esc(last.place)}`, 'pink') + tail);
  if (last.kind === 'changed' && from) return line('moved', `<s>${it.history[0].fromTime ? clock(from) : 'no time'}</s> ${mark(clock(it.due), 'pink')}${tail}`);
  return line('moved', `${mark('Changed', 'pink')} The first date was not in this chat.${tail}`);
}

function calendarLink(it) {
  const p = (n) => String(n).padStart(2, '0'), ymd = (d) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
  const full = (d) => `${ymd(d)}T${p(d.getHours())}${p(d.getMinutes())}00`;
  const next = new Date(it.due.getFullYear(), it.due.getMonth(), it.due.getDate() + 1);
  const dates = it.hasTime ? `${full(it.due)}/${full(it.until || new Date(+it.due + 1800000))}` : `${ymd(it.due)}/${ymd(next)}`;
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: it.title, dates, ...(it.place ? { location: it.place } : {}) })}`;
}

function row(it, view) {
  const { now, maker, done, hidden } = view;
  const ticked = done.has(it.key), whom = forWhom(it.audience);
  const more = [
    it.status === 'off' || it.action === 'attend' || it.action === 'do' ? '' : it.action === 'register' ? 'Register' : VERB[it.action],
    it.end ? `till ${day(it.end)}` : it.until && it.hasTime ? `till ${clock(it.until)}` : '',
    it.place ? `<b>${esc(it.place[0].toUpperCase() + it.place.slice(1))}</b>` : '',
    it.amount ? `<b>${money(it.amount)}</b>${it.lateFee ? `, late fee ${money(it.lateFee)}` : ''}` : it.lateFee ? `late fee ${money(it.lateFee)}` : '',
  ].filter(Boolean).join(' · ');
  const quotes = maker && it.quote ? [{ by: it.by, at: it.at, quote: it.quote }, ...it.history.filter((h) => h.quote !== it.quote)] : [];
  const open = it.status === 'open', last = it.history[it.history.length - 1];
  const told = last && last.by === it.by && +last.at === +it.at; // the change already names this sender and day
  const acts = it.status === 'off' ? '' : `<p class="acts">${open && !it.noDate && it.due >= at0(now) ? `<a class="link" href="${esc(calendarLink(it))}" target="_blank" rel="noopener noreferrer">Add to Google Calendar</a>` : ''}<button class="link" type="button" data-act="hide">${hidden.has(it.key) ? 'It is for me' : 'Not for me'}</button>${maker ? '' : '<button class="link" type="button" data-act="wrong">Looks wrong?</button>'}</p>`;
  const top = `<h4>${it.hasTime && open ? `<span class="t">${clock(it.due)}</span>` : ''}<span class="name">${esc(it.status === 'off' ? offName(it) : it.title)}</span>${whom ? ` <span class="for">${esc(whom)}</span>` : ''}</h4>
      ${more ? line('more', more) : ''}${moved(it, maker)}${it.asked > 1 ? line('more', `${mark(`Asked ${it.asked} times`, 'blue')} in the group`) : ''}
      ${doubts(it, view).map((d) => line('warn', esc(d))).join('')}${quotes.length && !told ? line('more', `${last ? 'First said by ' : it.official ? '' : 'Classmate: '}${esc(it.by)}, ${day(it.at)}`) : ''}`;
  const inside = quotes.map((q) => `<blockquote><small>${esc(q.by)}, ${day(q.at)}, ${clock(q.at)}</small>${withLinks(q.quote)}</blockquote>`).join('') + acts;
  return `<li class="it${ticked ? ' is-done' : ''}${it.status === 'cancelled' ? ' is-off' : ''}" id="it-${esc(it.key)}" data-key="${esc(it.key)}">
    ${inside ? `<details><summary>${top}</summary>${inside}</details>` : `<div>${top}</div>`}
    ${open ? `<button class="tick" type="button" data-act="done" aria-pressed="${ticked}" aria-label="Done: ${esc(it.title)}">${TICK}</button>` : ''}
  </li>`;
}

function days(items, view) {
  const groups = new Map();
  for (const it of items) { const k = it.noDate ? 'none' : dayKey(it.due); groups.set(k, [...(groups.get(k) || []), it]); }
  return [...groups].map(([k, list]) => {
    list.sort((a, b) => (b.status === 'off') - (a.status === 'off') || b.hasTime - a.hasTime || a.due - b.due);
    const d = list[0].due;
    const head = k === 'none' ? '<h3><span class="words">No date yet</span></h3>' : `<h3><span class="n">${d.getDate()}</span><span class="w">${WEEK[d.getDay()].slice(0, 3)}, ${MONTH[d.getMonth()]}</span><span class="far${[0, 1].includes(daysAway(d, view.now)) ? ' hl' : ''}">${away(d, view.now)}</span></h3>`;
    return `<section class="day">${head}<ul>${list.map((it) => row(it, view)).join('')}</ul></section>`;
  }).join('');
}

// Sorts items into what to show, and what to fold away with a reason
export function sortItems(items, { now, me, done, hidden }) {
  const out = { ahead: [], other: [], done: [], past: [] };
  for (const it of [...items].sort((a, b) => (a.noDate ? 1 : 0) - (b.noDate ? 1 : 0) || a.due - b.due)) {
    if (!isAhead(it, now)) out.past.push(it);
    else if (hidden.has(it.key) || appliesTo(it, me) === 'no') out.other.push(it);
    else if (done.has(it.key)) out.done.push(it);
    else out.ahead.push(it);
  }
  out.past.reverse();
  return out;
}

export function listHTML(items, view, openFolds = new Set()) {
  const g = sortItems(items, view);
  const fold = (id, name, list) => (list.length ? `<details class="fold" data-fold="${id}"${openFolds.has(id) ? ' open' : ''}><summary>${name} (${list.length})</summary>${days(list, view)}</details>` : '');
  const none = g.done.length || g.other.length ? 'Nothing left for you. Everything ahead is done or meant for someone else.' : items.length ? `Nothing is still ahead. ${plural(items.length, 'older thing')} below.` : 'No dates found in this chat. Written rules can miss things, so skim the group too.';
  return (g.ahead.length ? days(g.ahead, view) : `<p class="empty">${none}</p>`) + fold('done', 'Done', g.done) + fold('other', 'Not for you', g.other) + fold('past', 'Already past', g.past);
}
