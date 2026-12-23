// Scores Noticed on real, public course announcements. Needs internet the first time.
// Run: node eval/nptel.mjs            (add --list to see every item)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extract } from '../js/core/extract.js';
import { dayKey } from '../js/core/dates.js';
import { baseline, pair } from './score.mjs';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const truth = JSON.parse(fs.readFileSync(here('nptel.truth.json'), 'utf8'));
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', ndash: '–', mdash: '—', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', hellip: '…' };
const plain = (html) => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<(br|\/p|\/li|\/div|\/tr|\/h\d)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : NAMED[e] ?? m))
  .replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{2,}/g, '\n').trim();

async function page(id) {
  const file = here(`.cache/${id}.html`);
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  const html = await (await fetch(`https://onlinecourses-archive.nptel.ac.in/${id}/announcements`)).text();
  fs.mkdirSync(here('.cache'), { recursive: true });
  fs.writeFileSync(file, html);
  return html;
}

// The page lists newest first and gives only the day of each notice.
export function notices(html) {
  return html.split('<span class="gcb-announcement-title">').slice(1).map((p) => {
    const ms = +(/new Date\(([\d.e+]+)\)/.exec(p) || [])[1];
    let body = p.slice(p.indexOf('gcb-announcement-content'));
    body = body.slice(body.indexOf('>') + 1);
    const end = body.search(/<hr>|<\/section>|<div id="gcb-footer|<footer/i);
    return { at: new Date(ms), sender: 'Course staff', text: `${plain(p.slice(0, p.indexOf('</span>'))).replace(/\s+/g, ' ')}\n${plain(end > 0 ? body.slice(0, end) : body)}` };
  }).filter((n) => !Number.isNaN(+n.at)).reverse();
}

const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const has = (text, w) => [].concat(w).some((x) => text.includes(x));
const fits = (p, t) => { const n = p.title.toLowerCase(); return dayKey(p.due) === t.due && t.words.every((w) => has(n, w)) && !(t.not || []).some((w) => n.includes(w)); };

function score(list, course) {
  const owner = pair(list, course.items, fits);
  const extra = list.filter((p, k) => owner[k] < 0 && !course.optional.includes(dayKey(p.due)));
  const found = owner.map((t, k) => [course.items[t], list[k]]).filter(([t]) => t);
  const timed = found.filter(([t]) => t.time);
  return { right: found.length, of: course.items.length, extra: extra.length, timeRight: timed.filter(([t, p]) => p.hasTime && hhmm(p.due) === t.time).length, timeTotal: timed.length,
    missed: course.items.filter((_, t) => !owner.includes(t)).map((t) => `${t.words.flat()[0]} ${t.due}`), extras: extra.map((p) => `${p.title.slice(0, 50)} ${dayKey(p.due)}`) };
}

// A deadline is something to submit, pay, register for or do. It moved if it was given one day and later another.
const isDeadline = (it) => it.status === 'open' && ['submit', 'pay', 'register', 'do'].includes(it.action);
const movedDay = (it) => it.history.some((h) => h.kind === 'changed' && h.from && h.to && dayKey(h.from) !== dayKey(h.to));

export async function runCourses() {
  return Promise.all(truth.courses.map(async (course) => {
    const list = notices(await page(course.id));
    const { items } = extract(list);
    // The simple search gets the whole notice as its "name", which makes matching easier for it.
    const simple = baseline(list);
    return { course, count: list.length, items, noticed: score(items.filter((i) => i.status === 'open'), course), baseline: score(simple, course) };
  }));
}

if (process.argv[1]?.endsWith('nptel.mjs')) {
  const all = await runCourses();
  for (const set of [...new Set(all.map((r) => r.course.set))]) {
    const total = { noticed: [0, 0, 0, 0, 0], baseline: [0, 0, 0, 0, 0] };
    console.log(`\n${set.toUpperCase()}`);
    for (const r of all.filter((x) => x.course.set === set)) {
      console.log(`  ${r.course.id}  ${r.count} notices`);
      for (const k of ['noticed', 'baseline']) {
        const s = r[k];
        [s.right, s.of, s.extra, s.timeRight, s.timeTotal].forEach((v, i) => { total[k][i] += v; });
        console.log(`    ${k.padEnd(9)} right ${s.right}/${s.of}  extra ${s.extra}  times ${s.timeRight}/${s.timeTotal}${k === 'noticed' && s.missed.length ? `  missed: ${s.missed.join('; ')}` : ''}${k === 'noticed' && s.extras.length ? `  extra: ${s.extras.join('; ')}` : ''}`);
      }
      if (process.argv.includes('--list')) for (const i of r.items) console.log(`      ${i.status} ${dayKey(i.due)}${i.hasTime ? ' ' + hhmm(i.due) : ''} ${i.title}${i.history.length ? ` (changed ${i.history.length}x)` : ''}`);
    }
    for (const k of ['noticed', 'baseline']) { const t = total[k]; console.log(`  TOTAL ${k.padEnd(9)} right ${t[0]}/${t[1]}  extra ${t[2]}  times ${t[3]}/${t[4]}`); }
  }
  // How often a deadline moves at all, in the courses the rules had not seen while they were written
  const due = all.filter((r) => r.course.set !== 'tuning').flatMap((r) => r.items.filter(isDeadline).map((it) => [r.course, it])), moved = due.filter(([, it]) => movedDay(it));
  console.log(`\nMOVED after being announced: ${moved.length} of ${due.length} deadlines in the 13 unseen courses (ten of them were picked because they announce many extensions, so this is not a typical rate)`);
  if (process.argv.includes('--moved')) for (const [c, it] of moved) console.log(`  ${c.id} ${it.title}: ${it.history.filter((h) => h.from).map((h) => dayKey(h.from)).join(' > ')} > ${dayKey(it.due)}`);
}
