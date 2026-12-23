// The class link: packing, reading it back, what changed, and links that someone tampered with.
import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { extract } from '../js/core/extract.js';
import { toLink, fromLink, qrLink, plainLink, isBoardLink, forSharing, whatChanged, cleanTitle, pack, unpack } from '../js/core/board.js';
import { ask } from '../js/core/ask.js';
import { sentence, groupMessage, clock } from '../js/core/say.js';
import { choices, sortItems, listHTML } from '../js/ui/list.js';
import { qr } from '../js/core/qr.js';
import { dayKey } from '../js/core/dates.js';

const START = new Date(2026, 11, 16, 10, 0);
const chat = (...lines) => lines.map((l, i) => ({ at: new Date(+START + i * 5 * 60000), sender: l.slice(0, l.indexOf(': ')), text: l.slice(l.indexOf(': ') + 2) }));
const NOTICES = [
  'Priya (CR): DBMS assignment 3 due 18 Dec 5 pm',
  'Priya (CR): Exam fee Rs 1500 last date 24 Dec, late fee Rs. 200 after that',
  'Dr. Karthik Rao: OS lab exam for batch 2 on Monday 21 Dec at 9.30 am. Venue: LH 3',
  'Priya (CR): Hostel fee for 2nd years due 4 Jan, hostellers only',
  'Priya (CR): CN class tomorrow at 11 am',
  'Ravi: when is dbms assignment 3 due?',
  'Priya (CR): DBMS assignment 3 extended to 21 Dec',
  'Priya (CR): CN class cancelled',
];
const board = (lines, extra = {}) => { const messages = chat(...lines); const { items } = extract(messages); return { id: 'abc1234', name: 'CSE-B, 3rd year', made: messages[messages.length - 1].at, messages: messages.length, items: forSharing(items, messages[0].at), ...extra }; };
const HOME = 'https://nethra-r368.github.io/noticed/';

test('a board survives the trip through a link', async () => {
  const b = board(NOTICES);
  const link = await toLink(b, `${HOME}index.html?x=1#old`);
  assert.ok(link.startsWith(`${HOME}index.html#b=z`), link);
  assert.ok(isBoardLink(link));
  const got = await fromLink(link);
  assert.deepEqual([got.id, got.name, got.messages, +got.made], [b.id, b.name, b.messages, +b.made]);
  assert.deepEqual(got.items.map((i) => sentence(i, START, { short: true })), b.items.map((i) => sentence(i, START, { short: true })));
  assert.deepEqual(got.items.map((i) => i.key), b.items.map((i) => i.key));
  assert.deepEqual(got.items.map((i) => i.audience), b.items.map((i) => i.audience));
});

test('no names, messages or phone numbers are in the link', async () => {
  const b = board([...NOTICES, 'Priya (CR): Submit forms to Ravi 98765 43210 by 22 Dec']);
  b.items.forEach((i) => { i.title = cleanTitle(i.title, ['Priya (CR)', 'Ravi', 'Dr. Karthik Rao']); });
  const text = JSON.stringify(pack(b));
  for (const secret of ['Priya', 'Ravi', 'Karthik', '98765', 'after that', 'when is']) assert.ok(!text.includes(secret), secret);
});

test('names are cut out of titles, other words stay', () => {
  assert.equal(cleanTitle('Meeting with Dr. Karthik Rao', ['Dr. Karthik Rao']), 'Meeting with');
  assert.equal(cleanTitle('Ravindra project report', ['Ravi']), 'Ravindra project report');
  assert.equal(cleanTitle('Call 98765 43210 about ID card', []), 'Call about ID card');
});

test('the QR code carries the same list as digits, in fewer squares', async () => {
  const link = await toLink(board(NOTICES), HOME), scanned = qrLink(link);
  assert.match(scanned, /#b=n\d+$/);
  assert.equal(plainLink(scanned), link);
  assert.deepEqual((await fromLink(scanned)).items.map((it) => it.title), (await fromLink(link)).items.map((it) => it.title));
  assert.ok(qr(scanned).length < qr(link).length);
  for (const body of ['AAAB', 'AAAA', '_w']) assert.equal(plainLink(qrLink(`${HOME}#b=z${body}`)), `${HOME}#b=z${body}`, 'zeros at the front are kept');
  for (const bad of ['0', '7', '9'.repeat(300), '1'.repeat(9000)]) await assert.rejects(fromLink(`${HOME}#b=n${bad}`), /link/i);
});
test('a typical class board fits a link and a QR code', async () => {
  const lines = Array.from({ length: 30 }, (_, i) => `Priya (CR): ${['DBMS', 'OS', 'CN', 'DAA', 'TOC'][i % 5]} assignment ${i + 1} due ${18 + (i % 12)} Dec`);
  const link = await toLink(board(lines), HOME);
  assert.ok(link.length < 1500, `${link.length} characters for 30 deadlines`);
  assert.ok(qr(link));
});

test('the next link says what changed', async () => {
  const before = await fromLink(await toLink(board(NOTICES.slice(0, 6)), HOME));
  const after = await fromLink(await toLink(board([...NOTICES, 'Priya (CR): EVS record due 23 Dec']), HOME));
  const diff = whatChanged(before, after).map((c) => `${c.kind} ${c.item.title}`).sort();
  assert.deepEqual(diff, ['cancelled CN class', 'moved DBMS assignment 3', 'new EVS record']);
  assert.deepEqual(whatChanged(after, after), []);
});

test('a board made on another phone is still recognised', () => {
  const a = unpack(JSON.parse(JSON.stringify(pack(board(NOTICES.slice(0, 2))))));
  const b = unpack(JSON.parse(JSON.stringify(pack(board(NOTICES.slice(0, 2))))));
  b.items.forEach((i) => { i.key = `other-${i.key}`; });
  assert.deepEqual(whatChanged(a, b), []);
});

test('damaged and hostile links are refused or made harmless', async () => {
  const link = await toLink(board(NOTICES), HOME);
  await assert.rejects(fromLink(link.slice(0, -30)), /missing|damaged/);
  await assert.rejects(fromLink(`${HOME}#b=zAAAA`), /missing|damaged|not a class board/);
  await assert.rejects(fromLink(`${HOME}#hello`), /not a class board/);
  const evil = (data) => fromLink(`${HOME}#b=z${deflateRawSync(JSON.stringify(data)).toString('base64url')}`);
  await assert.rejects(evil({ a: 1 }), /not a class board/);
  await assert.rejects(evil([2, 'x', 'n', -5, 0, 0, []]), /damaged/);
  const b = await evil([2, 'x'.repeat(500), 'n'.repeat(500), 2541, 0, 'NaN', [['k', 4, 'T'.repeat(5000), 1, 99999, 'x', '////////', 'no', { a: 'Infinity', p: { toString: 1 } }], null, 7, ['k2', 99, null, 'soon']]]);
  assert.equal(b.items.length, 1);
  assert.deepEqual([b.items[0].title.length, b.items[0].due.getHours(), b.items[0].amount, b.name.length, b.messages], [140, 0, null, 60, 0]);
  const bomb = `${HOME}#b=z${deflateRawSync('['.repeat(5e6)).toString('base64url')}`;
  await assert.rejects(fromLink(bomb), /too large/);
});

test('the ask box answers, and admits when it cannot', () => {
  const { items } = extract(chat(...NOTICES, 'Priya (CR): EVS record due 23 Dec', 'Priya (CR): holiday tomorrow due to rain'));
  const titles = (q) => { const a = ask(q, items, START); return `${a.kind}: ${a.items.map((i) => i.title).join(', ')}`; };
  assert.equal(titles('when is dbms assignment due?'), 'one: DBMS assignment 3');
  assert.equal(titles('dbms last date eppo'), 'one: DBMS assignment 3');
  assert.equal(titles('fees?'), 'fees: Exam fee, Hostel fee');
  assert.equal(titles('os lab exam'), 'one: OS lab exam');
  assert.equal(titles('is there college tomorrow'), 'range: Holiday, CN class');
  assert.equal(titles('anything on monday?'), 'range: OS lab exam, DBMS assignment 3');
  assert.equal(titles('any exam this week'), 'range: OS lab exam');
  assert.equal(titles('what changed'), 'changes: CN class, DBMS assignment 3');
  assert.equal(titles('when is the toc assignment due'), 'none: ');
  assert.equal(titles('dbms exam date?'), 'none: DBMS assignment 3', 'an assignment is offered, but not given as the exam');
  assert.equal(titles('naalaikku enna irukku'), 'range: Holiday, CN class');
});

test('sentences and the message for the group', () => {
  const { items } = extract(chat(...NOTICES));
  assert.equal(sentence(items[0], START), 'DBMS assignment 3 is due Mon 21 Dec, 5 pm. It was Fri 18 Dec before; Priya (CR) changed it on Wed 16 Dec.');
  assert.equal(sentence(items[1], START), 'Exam fee is due Thu 24 Dec. Rs 1,500, late fee Rs 200.');
  assert.equal(sentence(items.find((i) => i.status === 'cancelled'), START, { short: true }), 'CN class (Thu 17 Dec) is cancelled.');
  const text = groupMessage(forSharing(items, START), { now: START, name: 'CSE-B', link: 'LINK' });
  assert.match(text, /\*Mon 21 Dec, 5 pm\*: submit DBMS assignment 3 \(was Fri 18 Dec\)/);
  assert.match(text, /~CN class~ cancelled/);
  assert.ok(!text.includes('Priya'));
  assert.equal(clock(new Date(2026, 0, 1, 23, 59)), 'midnight');
});

test('the QR code is the standard one', () => {
  // Fixed patterns of version 1: three corners, timing lines and the dark module
  const rows = qr('NOTICED').map((r) => [...r].join(''));
  assert.equal(rows.length, 21);
  assert.equal(rows[0].slice(0, 8), '11111110');
  assert.equal(rows[6].slice(8, 13), '10101');
  assert.equal(rows[13][8], '1');
  assert.equal(qr('x'.repeat(2953)).length, 177);
  assert.equal(qr('x'.repeat(2954)), null);
});

const NOBODY = { me: {}, done: new Set(), hidden: new Set(), maker: false };

test('fees add up, and a question about one fee finds only that one', () => {
  const { items } = extract(chat('Priya (CR): Exam fee Rs 1500 last date 24 Dec, late fee Rs. 200 after that', 'Priya (CR): Bus fee Rs 4000 to be paid by 28 Dec', 'Priya (CR): Library dues to be paid by 30 Dec', 'Priya (CR): OS lab exam on 21 Dec at 9 am'));
  const fees = ask('fees?', items, START);
  assert.equal(fees.items.length, 3);
  assert.equal(fees.label, 'Rs 5,500 still to pay, and 1 with no amount given. Paying late adds Rs 200.');
  assert.match(ask('any fees tomorrow?', items, START).label, /^Nothing to pay tomorrow\. Rs 5,500/);
  assert.deepEqual(ask('exam fee?', items, START).items.map((i) => i.amount), [1500]);
});

test('something postponed with no new date stays on a classmate\'s list', async () => {
  const got = await fromLink(await toLink(board(['Priya (CR): Placement talk on 18 Dec', 'Priya (CR): Placement talk is postponed, new date will be announced']), HOME));
  const { ahead, past } = sortItems(got.items, { ...NOBODY, now: START });
  assert.deepEqual([ahead.length, past.length, ahead[0].status], [1, 0, 'moved']);
});

test('the list offers only the choices that matter for this class', () => {
  const { items } = extract(chat(...NOTICES));
  const labels = (me) => choices(items, { now: START, me }).map((c) => c.label);
  assert.deepEqual(labels({}), ['2nd year', 'Another year', 'Batch 2', 'Another batch', 'Hostel', 'Day scholar']);
  assert.deepEqual(labels({ batch: '3' }).slice(2, 5), ['Batch 2', 'Batch 3', 'Another batch']);
  const shown = (me) => sortItems(items, { ...NOBODY, me, now: START }).ahead.length;
  assert.equal(shown({ batch: '-' }), shown({}) - 1);
  assert.equal(shown({ batch: '2' }), shown({}));
  assert.deepEqual(choices(items.filter((i) => !Object.keys(i.audience).length), { now: START, me: {} }), []);
});

test('a message cannot put its own code on the page', () => {
  const { items } = extract(chat('<img src=x onerror=alert(1)>: <b onclick=x>DBMS</b> record <script>alert(1)</script> due 21 Dec, venue: <i>LH 3</i> https://ok.example/"onmouseover="x'));
  assert.equal(items.length, 1);
  const html = listHTML(items, { ...NOBODY, now: START, maker: true });
  assert.ok(!/<(?:img|script|b on|i>)/i.test(html), html);
  assert.ok(!/"\s*onmouseover=/i.test(html), html);
});
