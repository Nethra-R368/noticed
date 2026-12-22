// Compares Noticed with a simple baseline on chats whose right answers were written down first.
// Run: node eval/score.mjs
import fs from 'node:fs';
import { parseChat } from '../js/core/parse.js';
import { extract } from '../js/core/extract.js';
import { findDates, findTime, dayKey } from '../js/core/dates.js';

// Baseline: what a plain "find the dates" search does. Every message with a written date
// (18th Dec, 24/12/2026) becomes a task with the first such date. No weekdays or "tomorrow",
// no following changes, no skipping questions or repeats.
export function baseline(messages) {
  const out = [];
  for (const m of messages) {
    const d = findDates(m.text, m.at).find((x) => x.kind === 'explicit');
    if (!d) continue;
    const t = findTime(m.text);
    const due = new Date(d.date);
    if (t && !t.same) due.setHours(t.h, t.m);
    out.push({ title: m.text, quote: m.text, due, hasTime: !!(t && !t.same) });
  }
  return out;
}

const hhmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export function score(predicted, truth) {
  const used = new Set();
  let right = 0, timeRight = 0, timeTotal = 0;
  const missed = [];
  for (const t of truth) {
    const i = predicted.findIndex((p, k) => !used.has(k) && dayKey(p.due) === t.due &&
      t.words.every((w) => `${p.title} ${p.quote}`.toLowerCase().includes(w)));
    if (i < 0) { missed.push(t.words.join(' ')); continue; }
    used.add(i);
    right++;
    if (t.time) { timeTotal++; if (predicted[i].hasTime && hhmm(predicted[i].due) === t.time) timeRight++; }
  }
  return { right, of: truth.length, extra: predicted.length - used.size, timeRight, timeTotal, missed };
}

export function run(truthFile) {
  const truth = JSON.parse(fs.readFileSync(truthFile, 'utf8'));
  const msgs = parseChat(fs.readFileSync(new URL('../' + truth.chat, import.meta.url), 'utf8'));
  const ours = extract(msgs).items.filter((x) => x.status === 'open');
  return { chat: truth.chat, noticed: score(ours, truth.items), baseline: score(baseline(msgs), truth.items) };
}

if (process.argv[1] && process.argv[1].endsWith('score.mjs')) {
  const dir = new URL('.', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.truth.json')).sort()) {
    const r = run(new URL(f, dir));
    console.log(`\n${r.chat}`);
    for (const k of ['noticed', 'baseline']) {
      const s = r[k];
      console.log(`  ${k.padEnd(9)} right ${s.right}/${s.of}  wrong or extra ${s.extra}  times right ${s.timeRight}/${s.timeTotal}${s.missed.length ? '  missed: ' + s.missed.join('; ') : ''}`);
    }
  }
}
