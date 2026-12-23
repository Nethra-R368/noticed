// Builds a calendar file (.ics) that Google Calendar, Apple Calendar and Outlook can import.
// Every item keeps one id for life, and its number goes up with each change, so a calendar that
// supports updates moves the old entry instead of adding a second one.
import { VERB, trail, offName, rupees } from './say.js';

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const local = (d) => `${ymd(d)}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const utc = (d) => d.toISOString().replace(/[-:]|\.\d+/g, '');
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Lines may hold 75 bytes. Tamil and Hindi letters take three bytes each, so bytes are counted, not letters.
function fold(line) {
  const size = (c) => new TextEncoder().encode(c).length;
  let out = '', used = 0;
  for (const c of line) {
    const n = size(c);
    if (used + n > 74) { out += '\r\n '; used = 1; }
    out += c; used += n;
  }
  return out;
}

export function toICS(items, { now = new Date(), name = 'Class deadlines', link = '' } = {}) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Noticed//Class deadlines//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${esc(name)}`];
  for (const it of items) {
    if (it.noDate || !it.due) continue;
    const last = it.end || it.due, next = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
    const end = it.until && it.until > it.due ? it.until : new Date(it.due.getTime() + 30 * 60000);
    const off = it.status === 'cancelled';
    const verb = it.action === 'attend' || it.action === 'off' || it.action === 'do' ? '' : `${VERB[it.action]}: `;
    const about = [
      ...trail(it),
      it.amount ? `Amount: ${rupees(it.amount)}${it.lateFee ? `, late fee ${rupees(it.lateFee)}` : ''}` : '',
      it.quote ? `Said by ${it.by}: "${it.quote}"` : '',
      link,
    ].filter(Boolean).join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${it.key}@noticed`,
      `SEQUENCE:${it.history.length}`,
      `DTSTAMP:${utc(now)}`,
      it.hasTime ? `DTSTART:${local(it.due)}` : `DTSTART;VALUE=DATE:${ymd(it.due)}`,
      it.hasTime ? `DTEND:${local(end)}` : `DTEND;VALUE=DATE:${ymd(next)}`,
      `SUMMARY:${esc(`${off ? 'Cancelled: ' : it.status === 'moved' ? 'Postponed, no new date: ' : verb}${it.status === 'off' ? offName(it) : it.title}`)}`,
      ...(about ? [`DESCRIPTION:${esc(about)}`] : []),
      ...(it.place ? [`LOCATION:${esc(it.place)}`] : []),
      `STATUS:${off ? 'CANCELLED' : 'CONFIRMED'}`,
      'TRANSP:TRANSPARENT',
      // A day before, or 6 pm the evening before when there is no time.
      ...(it.status === 'open' ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(it.title)}`, `TRIGGER:${it.hasTime ? '-P1D' : '-PT6H'}`, 'END:VALARM'] : []),
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
