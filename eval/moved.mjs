// How often does a deadline move after it is announced? Counted on real, public course notices.
// Run: node eval/moved.mjs            (downloads 30 public pages the first time)
//      --list shows every change, --svg draws img/moved.svg again
import fs from 'node:fs';
import { extract } from '../js/core/extract.js';
import { dayKey } from '../js/core/dates.js';
import { notices, page } from './nptel.mjs';

// Every course page we opened, in the order we opened them. None was left out for having few changes.
const COURSES = ['noc17_ce21', 'noc17_mg12', 'noc17_mm05', 'noc17_cs21', 'noc17_cs28', 'noc18_cs01',
  'noc17_ch05', 'noc17_bt10', 'noc17_hs15', 'noc17_ec08', 'noc17_ee12', 'noc17_me20', 'noc18_cs10', 'noc18_ma03', 'noc18_mg05', 'noc18_hs20', 'noc17_ma10', 'noc17_ph05',
  'noc18_ee08', 'noc18_me15', 'noc17_cs05', 'noc17_cs12', 'noc18_cs05', 'noc18_ce10', 'noc17_ge04', 'noc18_bt05', 'noc17_ce10', 'noc17_me10', 'noc18_ph02', 'noc18_ec05'];

// A deadline is something to submit, pay, register for or do. It moved if it was given one day and later another.
const isDeadline = (it) => it.status === 'open' && ['submit', 'pay', 'register', 'do'].includes(it.action);
const changes = (it) => it.history.filter((h) => h.kind === 'changed' && h.from && h.to && dayKey(h.from) !== dayKey(h.to));
// NPTEL sets the dates to register and pay for its exams for many courses at once, so those are also counted apart.
const isExam = (it) => /exam/i.test(it.title);

const all = await Promise.all(COURSES.map(async (id) => ({ id, due: extract(notices(await page(id))).items.filter(isDeadline) })));
const count = (list) => `${list.filter((it) => changes(it).length).length} of ${list.length}`;
const some = all.filter((c) => c.due.length), due = some.flatMap((c) => c.due);
if (process.argv.includes('--list')) for (const c of some) for (const it of c.due) if (changes(it).length) console.log(`${c.id}  ${it.title}: ${changes(it).map((h) => dayKey(h.from)).join(' > ')} > ${dayKey(it.due)}`);
console.log(`${all.length} courses opened, ${some.length} with deadlines`);
console.log(`Deadlines that moved: ${count(due)}`);
console.log(`  dates to register or pay for the exam: ${count(due.filter(isExam))}`);
console.log(`  everything else, mostly weekly assignments: ${count(due.filter((it) => !isExam(it)))}`);
console.log(`Courses where at least one deadline moved: ${some.filter((c) => c.due.some((it) => changes(it).length)).length} of ${some.length}`);

if (process.argv.includes('--svg')) {
  const cols = some.map((c) => c.due.sort((a, b) => a.due - b.due).map((it) => (changes(it).length ? 1 : 0))).sort((a, b) => a.length - b.length);
  const W = 22, H = 14, GX = 5, GY = 4, rows = Math.max(...cols.map((c) => c.length)), w = cols.length * (W + GX) - GX, h = rows * (H + GY) - GY;
  const squares = cols.map((c, x) => c.map((hot, y) => `<path class="${hot ? 'm' : 's'}" d="M${x * (W + GX)} ${h - H - y * (H + GY)}h${W}v${H}h-${W}z"/>`).join('')).join('\n');
  fs.writeFileSync(new URL('../img/moved.svg', import.meta.url), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><title>Each column is a course, each square a deadline. Pink ones moved after they were announced.</title><style>.s{fill:#c6ccd5}.m{fill:#ff8fd0}@media(prefers-color-scheme:dark){.s{fill:#434a56}}</style>\n${squares}\n</svg>\n`);
  console.log(`img/moved.svg: ${w} x ${h}`);
}
