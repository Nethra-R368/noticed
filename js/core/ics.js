// Builds a calendar file (.ics) that Google Calendar, Apple Calendar and Outlook can import.
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const local = (d) => `${ymd(d)}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

function fold(line) {
  const out = [];
  let s = line;
  while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); }
  out.push(s);
  return out.join('\r\n');
}

const VERB = { pay: 'Pay', submit: 'Submit', register: 'Register', bring: 'Bring', attend: 'Attend', do: 'Do' };

export function toICS(items, { now = new Date() } = {}) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Noticed//Class deadlines//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const it of items) {
    const next = new Date(it.due.getFullYear(), it.due.getMonth(), it.due.getDate() + 1);
    const end = new Date(it.due.getTime() + 30 * 60000);
    const said = `Said by ${it.by} on ${it.at.toDateString()}: "${it.quote}"`;
    const changed = it.history.map((h) => `Changed by ${h.by}: "${h.quote}"`).join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:noticed-${ymd(it.due)}-${it.id}-${it.title.length}@noticed`,
      `DTSTAMP:${local(now)}`,
      it.hasTime ? `DTSTART:${local(it.due)}` : `DTSTART;VALUE=DATE:${ymd(it.due)}`,
      it.hasTime ? `DTEND:${local(end)}` : `DTEND;VALUE=DATE:${ymd(next)}`,
      `SUMMARY:${esc(`${VERB[it.action] || 'Do'}: ${it.title}`)}`,
      `DESCRIPTION:${esc([said, changed].filter(Boolean).join('\n'))}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(it.title)}`, 'TRIGGER:-P1D', 'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
