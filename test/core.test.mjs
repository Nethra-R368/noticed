import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { findDates, findTime, dayKey } from '../js/core/dates.js';
import { parseChat, readZipText } from '../js/core/parse.js';
import { extract, isQuestion, audienceOf, appliesTo } from '../js/core/extract.js';
import { toICS } from '../js/core/ics.js';
import { run } from '../eval/score.mjs';

const sent = new Date(2026, 11, 22, 10, 0); // Tuesday 22 Dec 2026
const first = (t, at = sent) => findDates(t, at).filter((d) => !d.neg).map((d) => dayKey(d.date));

test('written dates, with and without a year', () => {
  assert.deepEqual(first('submit on 18th Dec'), ['2026-12-18']);
  assert.deepEqual(first('pay by 24/12/2026'), ['2026-12-24']);
  assert.deepEqual(first('review on 4th January'), ['2027-01-04']);
  assert.deepEqual(first('closes on 12.01.2027'), ['2027-01-12']);
  assert.deepEqual(first('due Jan 9'), ['2027-01-09']);
});

test('relative dates and weekdays', () => {
  assert.deepEqual(first('closes tmrw'), ['2026-12-23']);
  assert.deepEqual(first('postponed to day after tomorrow'), ['2026-12-24']);
  assert.deepEqual(first('fill it before Friday'), ['2026-12-25']);
  const tue = findDates('on Tuesday', sent)[0];
  assert.equal(dayKey(tue.date), '2026-12-29');
  assert.ok(tue.ambiguous, 'the same weekday as today is flagged');
});

test('things that look like dates but are not', () => {
  assert.deepEqual(first('in the 2nd hour'), []);
  assert.deepEqual(first('Reminder 3rd years'), []);
  assert.deepEqual(first('Unit 3-4 only'), []);
  assert.deepEqual(first('class at 5.30 pm'), []);
  assert.deepEqual(first('3rd Jan, not 2nd'), ['2027-01-03']);
});

test('times', () => {
  assert.deepEqual(findTime('before 5 pm'), { h: 17, m: 0, raw: '5 pm', index: 7, end: 11 });
  assert.equal(findTime('due 2nd august, 2017 23.59 Hrs').m, 59);
  assert.equal(findTime("5 o'clock").h, 17, 'a bare 5 is taken as evening');
  assert.equal(findTime('by 11:59 pm').h, 23);
  assert.equal(findTime('by EOD').m, 59);
  assert.ok(findTime('same time').same);
});

test('reads Android and iPhone exports, including long messages', () => {
  const a = parseChat('22/12/26, 9:14\u202fpm - Priya (CR): Lab record due\non 24 Dec\n22/12/26, 9:15 pm - Priya added Arjun');
  assert.equal(a.length, 1);
  assert.equal(a[0].text, 'Lab record due\non 24 Dec');
  assert.equal(a[0].at.getHours(), 21);
  const i = parseChat('[02/01/27, 8:50:03 AM] Harish CR: last date is 5/1\n[02/01/27, 9:02:47 PM] Divya: <Media omitted>');
  assert.equal(i.length, 1);
  assert.equal(i[0].sender, 'Harish CR');
  assert.equal(dayKey(i[0].at), '2027-01-02');
});

test('reads the iPhone .zip export', async () => {
  const text = '[02/01/27, 8:50:03 AM] Harish CR: Submit by 5/1\n';
  const data = zlib.deflateRawSync(Buffer.from(text));
  const name = Buffer.from('_chat.txt');
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(text.length, 22); local.writeUInt16LE(name.length, 26);
  const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(text.length, 24); cd.writeUInt16LE(name.length, 28); cd.writeUInt32LE(0, 42);
  const body = Buffer.concat([local, name, data]);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(cd.length + name.length, 12); end.writeUInt32LE(body.length, 16);
  const zip = Buffer.concat([body, cd, name, end]);
  const out = await readZipText(zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.length));
  assert.equal(out, text);
});

test('questions are not tasks', () => {
  assert.ok(isQuestion('is it 18th or 19th?'));
  assert.ok(isQuestion('Is the record due Monday or Tuesday?'));
  assert.ok(!isQuestion('Submit by Monday.'));
});

test('who an item is for', () => {
  assert.deepEqual(audienceOf('Reminder 3rd years: report by 23 Dec'), { year: 3 });
  assert.deepEqual(audienceOf('Only for hostellers: fee due'), { stay: 'hostel' });
  assert.deepEqual(audienceOf('CSE-B students bring records'), { section: 'B', dept: 'CSE' });
  assert.equal(appliesTo({ audience: { year: 3 } }, { year: 2 }), 'no');
  assert.equal(appliesTo({ audience: { year: 3 } }, {}), 'unknown');
  assert.equal(appliesTo({ audience: {} }, { year: 2 }), 'yes');
});

test('the sample chat: changes, repeats, cancelled class', () => {
  const { items, stats } = extract(parseChat(fs.readFileSync(new URL('../sample/class-group.txt', import.meta.url), 'utf8')));
  const find = (w) => items.find((i) => i.title.toLowerCase().includes(w));
  assert.equal(dayKey(find('dbms').due), '2026-12-21');
  assert.equal(find('dbms').due.getHours(), 17, '"same time" keeps 5 pm');
  assert.equal(find('dbms').status, 'open', 'a cancelled DBMS class does not cancel the DBMS assignment');
  assert.equal(dayKey(find('quiz').due), '2026-12-22');
  assert.equal(dayKey(find('cn mini project report').due), '2027-01-03');
  assert.equal(dayKey(find('review').due), '2027-01-04', 'review date unchanged');
  assert.equal(find('exam fee').repeats, 2);
  assert.deepEqual([stats.questions, stats.answered], [2, 2], 'both questions about a date had already been answered');
});

test('measured results stay as reported in the README', () => {
  const dev = run(new URL('../eval/class-group.truth.json', import.meta.url));
  assert.deepEqual([dev.noticed.right, dev.noticed.extra, dev.baseline.right, dev.baseline.extra], [11, 0, 6, 3]);
  const big = run(new URL('../eval/cse-b.truth.json', import.meta.url));
  assert.deepEqual([big.noticed.right, big.noticed.extra, big.noticed.timeRight, big.baseline.right, big.baseline.extra], [22, 0, 10, 15, 8]);
  const held = run(new URL('../eval/held-out.truth.json', import.meta.url));
  assert.deepEqual([held.noticed.right, held.noticed.extra, held.baseline.right, held.baseline.extra], [8, 0, 4, 2]);
});

test('calendar file', () => {
  const due = new Date(2026, 11, 28, 9, 30);
  const item = { key: 'k1', status: 'open', action: 'bring', title: 'Hall ticket, ID card', due, hasTime: true, by: 'Priya', at: sent, quote: 'கொண்டு வாங்க; hall ticket '.repeat(6), history: [] };
  const ics = toICS([item], { now: sent });
  assert.match(ics, /DTSTART:20261228T093000/);
  assert.match(ics, /SUMMARY:Bring: Hall ticket\\, ID card/);
  assert.match(ics, /UID:k1@noticed\r\nSEQUENCE:0/);
  assert.match(ics, /TRIGGER:-P1D/);
  assert.ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75), 'lines hold 75 bytes, also in Tamil');

  // After a change the entry keeps its id and gets a higher number
  const moved = { ...item, due: new Date(2026, 11, 30), hasTime: false, history: [{ kind: 'changed', from: due, to: new Date(2026, 11, 30), by: 'Priya', at: sent }] };
  const later = toICS([moved, { ...item, key: 'k2', status: 'cancelled', history: [{ kind: 'cancelled', from: due, by: 'Priya', at: sent }] }], { now: sent });
  assert.match(later, /UID:k1@noticed\r\nSEQUENCE:1/);
  assert.match(later, /TRIGGER:-PT6H/, 'with no time, the reminder comes at 6 pm the evening before');
  assert.match(later, /SUMMARY:Cancelled: Hall ticket/);
  assert.match(later, /STATUS:CANCELLED/);
});
