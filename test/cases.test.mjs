// Short conversations and what a student should end up with. "CR" is the class rep.
// All are said from Wednesday 16 December 2026, 10:00 am, five minutes apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { extract } from '../js/core/extract.js';
import { dayKey } from '../js/core/dates.js';
import { bigChat } from './big-chat.mjs';

const START = new Date(2026, 11, 16, 10, 0);
const NAMES = { CR: 'Priya (CR)', Sir: 'Dr. Karthik Rao' };
function chat(...lines) {
  return lines.map((l, i) => {
    const at = l.indexOf(': ');
    const who = l.slice(0, at);
    return { at: new Date(+START + i * 5 * 60000), sender: NAMES[who] || who, text: l.slice(at + 2) };
  });
}
const time = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
// "2026-12-18 17:00 submit DBMS assignment 2"; cancelled, moved and off items start with that word.
const show = (i) => `${i.status === 'open' ? '' : i.status + ' '}${i.noDate ? 'no date' : dayKey(i.due)}${i.hasTime ? ' ' + time(i.due) : ''} ${i.action} ${i.title}`;
const read = (...lines) => extract(chat(...lines));
const list = (...lines) => read(...lines).items.map(show);

const CASES = {
  'a timetable under one heading': [['CR: Internal exam time table\n28 Dec - DBMS\n30 Dec - OS\n2 Jan - CN'],
    ['2026-12-28 attend DBMS internal exam', '2026-12-30 attend OS internal exam', '2027-01-02 attend CN internal exam']],
  'one notice split over two messages': [['CR: DBMS assignment 2 uploaded in classroom', 'CR: last date 18th dec 5pm'], ['2026-12-18 17:00 submit DBMS assignment 2']],
  'a poster-style notice': [['CR: Placement orientation\nDate: 5 Jan\nTime: 10 am\nVenue: Seminar Hall'], ['2027-01-05 10:00 attend Placement orientation']],
  'two deadlines in one sentence': [['CR: submit the DBMS record by 5 Jan and OS record by 8 Jan'], ['2027-01-05 submit DBMS record', '2027-01-08 submit OS record']],
  'two batches in one sentence': [['CR: Batch 1 lab exam on Monday, Batch 2 on Tuesday'], ['2026-12-21 attend Lab exam', '2026-12-22 attend Lab exam']],
  'two years in one message': [['CR: 3rd years: report by 23 Dec. 2nd years: report by 28 Dec'], ['2026-12-23 submit Report', '2026-12-28 submit Report']],
  'Tamil in English letters': [['CR: fees naalanniku kulla kattanum', 'CR: OS class illa naalaiku'], ['2026-12-18 pay Fees', 'cancelled 2026-12-17 attend OS class']],
  'Tamil script': [['CR: நாளைக்கு DBMS assignment சமர்ப்பிக்க வேண்டும்'], ['2026-12-17 submit DBMS assignment']],
  'Hindi in English letters': [['CR: kal tak DBMS assignment jama karna hai', 'CR: exam fee parso tak bharna hai'], ['2026-12-17 submit DBMS assignment', '2026-12-18 pay Exam fee']],
  'a question answered with only a date': [['Priya: anyone knows when is dbms assignment due', 'CR: 18th'], ['2026-12-18 submit DBMS assignment']],
  '"extended by a week" with no date': [['CR: Physics lab record due 18 Dec', 'CR: Physics lab record submission extended by a week'], ['2026-12-25 submit Physics lab record']],
  '"preponed by 2 days"': [['CR: DBMS exam on 30 Dec', 'CR: DBMS exam preponed by 2 days'], ['2026-12-28 attend DBMS exam']],
  'postponed to a weekday means one after the old date': [['CR: DBMS test on Monday 21 Dec', 'CR: DBMS test postponed to Friday'], ['2026-12-25 attend DBMS test']],
  'only the time changes': [['CR: DBMS class tomorrow at 9 am', 'CR: DBMS class shifted to 2 pm'], ['2026-12-17 14:00 attend DBMS class']],
  'postponed with no new date, then a date': [['CR: DBMS exam on 21 Dec', 'CR: DBMS exam is postponed', 'CR: DBMS exam will be on 5 Jan'], ['2027-01-05 attend DBMS exam']],
  'postponed, and the first date was never in the chat': [['CR: DBMS exam is postponed'], ['moved no date attend DBMS exam']],
  'week 4 is not week 5': [['Sir: Week 4 assignment due 18 Dec', 'Sir: Week 5 assignment due 25 Dec', 'Sir: Week 4 assignment extended to 20 Dec'], ['2026-12-20 submit Week 4 assignment', '2026-12-25 submit Week 5 assignment']],
  'the OS lab change leaves the DBMS lab alone': [['CR: DBMS lab exam on 21 Dec', 'CR: OS lab exam on 22 Dec', 'CR: OS lab exam cancelled'], ['2026-12-21 attend DBMS lab exam', 'cancelled 2026-12-22 attend OS lab exam']],
  'things to bring move with their exam': [['CR: bring calculator tomorrow for the DSP test', 'CR: DSP test is tomorrow', 'CR: DSP test moved to Friday'], ['2026-12-18 bring Calculator (DSP test)', '2026-12-18 attend DSP test']],
  'no extension means no change': [['CR: DBMS assignment 3 deadline is 18 Dec', 'Sir: No extension will be given for DBMS assignment 3'], ['2026-12-18 submit DBMS assignment 3']],
  'crossed-out text in WhatsApp': [['CR: *DBMS* _assignment 3_ due ~18th~ 20th Dec'], ['2026-12-20 submit DBMS assignment 3']],
  'people talking about their own plans': [['Ravi: party tomorrow at 7 pm', 'Ravi: my exam is on 5th', 'Ravi: bring food tomorrow', 'Ravi: hw r u, see you tomorrow'], []],
  'an extension that is taken back': [['CR: Assignment 4 due 20 Dec', 'CR: Assignment 4 extended till 27 Dec', 'CR: Sorry, assignment 4 has not been extended. Please ignore my previous message'], ['2026-12-20 submit Assignment 4']],
  'two things "respectively"': [['CR: DBMS and OS assignments are due on 21 Dec and 23 Dec respectively'], ['2026-12-21 submit DBMS assignment', '2026-12-23 submit OS assignment']],
  'cancelled and moved in one message': [['CR: Live session on Thursday 6 pm', 'CR: We could not hold the live session today. We will have it on Friday at 5 pm'], ['2026-12-18 17:00 attend Live session']],
  'when something will be posted is not a deadline': [['Sir: Week 3 lectures are live today. Assignment 3 will be released on Monday', 'Sir: Solutions will be uploaded on Friday'], []],
  'last year typed by mistake': [['CR: DBMS record due 05.01.2026'], ['2027-01-05 submit DBMS record']],
  'a sum in a maths answer is not a date': [['Ravi: in assignment 2 replace (1/4) by (1/16)', 'Ravi: the factor will be cancelled out in assignment 2'], []],
  '"3rd Saturday" is not the 3rd': [['CR: Alumni workshop on 3rd Saturday'], ['2026-12-19 attend Alumni workshop']],
  'week 4 assignment and week 4 programming assignment are two things': [['Sir: Week 4 assignment due 18 Dec', 'Sir: Week 4 programming assignment due 20 Dec', 'Sir: Week 4 programming assignment extended to 22 Dec'], ['2026-12-18 submit Week 4 assignment', '2026-12-22 submit Week 4 programming assignment']],
  'a cancelled class is not a cancelled assignment': [['CR: TOC assignment 2 due tomorrow, sir said in class', "CR: Tomorrow's TOC class is cancelled"], ['2026-12-17 submit TOC assignment 2', 'cancelled 2026-12-17 attend TOC class']],
  'a cancelled football game cancels nothing else': [['Sir: DBMS quiz 2 on Monday', 'Ravi: turf cancelled due to rain'], ['2026-12-21 attend DBMS quiz 2']],
  'one time for both batches': [['Sir: OS lab exam: batch 1 on 21 Dec and batch 2 on 22 Dec, both at 9 am'], ['2026-12-21 09:00 attend OS lab exam', '2026-12-22 09:00 attend OS lab exam']],
  'one time for a whole timetable': [['CR: Model exam timetable:\n21 Dec - DBMS\n22 Dec - OS\nAll at 9.30 am'], ['2026-12-21 09:30 attend DBMS model exam', '2026-12-22 09:30 attend OS model exam']],
  'a camp and its registration': [['CR: Blood donation camp on Saturday 19 Dec, 10 am. Register by 17 Dec'], ['2026-12-19 10:00 attend Blood donation camp', '2026-12-17 register Blood donation camp registration']],
  'parts of a project': [['Sir: CN mini project report by 6 Jan. Demo will be on 8 Jan'], ['2027-01-06 submit CN mini project report', '2027-01-08 attend CN mini project demo']],
  'a holiday': [['CR: holiday tomorrow due to heavy rain'], ['off 2026-12-17 off Holiday']],
};
for (const [name, [lines, expected]] of Object.entries(CASES)) test(name, () => assert.deepEqual(list(...lines), expected));

test('unsure matches are flagged, not hidden', () => {
  const { items } = read('Sir: DBMS assignment 1 due 20 Dec', 'Sir: OS assignment 1 due 20 Dec', 'CR: assignment deadline extended to 23 Dec');
  assert.equal(items[1].history[0].unsure, true, 'the change did not say which assignment');
  assert.ok(items[0].maybe, 'the other assignment carries a note');
});

test('a classmate cannot move what the class rep said', () => {
  const [quiz] = read('CR: OS quiz on Monday', 'Ravi: OS quiz on Tuesday it seems').items;
  assert.equal(dayKey(quiz.due), '2026-12-21');
  assert.equal(dayKey(quiz.doubt.date), '2026-12-22');
});

test('a classmate cannot cancel it either, but the rumour is shown', () => {
  const [quiz] = read('CR: OS quiz on Monday', 'Ravi: OS quiz is cancelled it seems').items;
  assert.equal(quiz.status, 'open');
  assert.ok(quiz.doubt.cancelled);
  const [sure] = read('CR: OS quiz on Monday', 'Ravi: OS quiz is cancelled it seems', 'CR: OS quiz moved to Tuesday').items;
  assert.equal(sure.doubt, null, 'the class rep settles it');
});

test("the class rep's message replaces the rumour that came first", () => {
  const [exam] = read('Ravi: bro DBMS model exam is on 21st it seems', 'CR: DBMS model exam on 21 Dec, 9.30 am').items;
  assert.deepEqual([exam.title, exam.by, exam.official, exam.hasTime], ['DBMS model exam', 'Priya (CR)', true, true]);
});

test('a weekday that does not match the date is flagged', () => {
  assert.equal(read('CR: Tuesday 17 Dec is the last date for the abstract').items[0].mismatch, 'Tuesday');
});

test('month-first dates are only used when the weekday proves it', () => {
  assert.equal(dayKey(read('CR: 12/21 (Monday) CN project review').items[0].due), '2026-12-21');
  assert.equal(dayKey(read('CR: CN project review on 5/1').items[0].due), '2027-01-05');
});

test('fees, places and holidays', () => {
  const { items } = read('CR: Exam fee Rs 1500 last date 24 Dec, late fee Rs. 200 after that', 'CR: DBMS lab exam on Friday 9.30 am. Venue: LH 3', 'CR: DBMS lab exam venue changed to CSE Block', 'CR: College closed on Friday');
  assert.deepEqual([items[0].amount, items[0].lateFee], [1500, 200]);
  assert.equal(items[1].place, 'CSE Block');
  assert.equal(items[1].holiday, true, 'an exam on a day the college is closed is worth checking');
});

test('counts questions the chat had already answered', () => {
  const { stats, items } = read('CR: DBMS assignment 3 due 18 Dec', 'Ravi: when is dbms assignment 3 due?', 'Kavya: dbms assignment last date?', 'Ravi: is the library open?');
  assert.deepEqual([stats.questions, stats.answered], [2, 2]);
  assert.equal(items[0].asked, 2);
});

test('the same message gives the same key when the chat grows', () => {
  const a = read('CR: DBMS assignment 3 due 18 Dec').items[0];
  const b = read('CR: DBMS assignment 3 due 18 Dec', 'CR: DBMS assignment 3 extended to 20 Dec').items[0];
  assert.equal(a.key, b.key);
});

test('every message gets one mark for the chat map', () => {
  const { marks } = read('CR: DBMS assignment 3 due 18 Dec', 'Ravi: ok', 'Ravi: when is it due?', 'CR: DBMS assignment 3 extended to 20 Dec');
  assert.deepEqual(marks.map((m) => m.role), ['task', 'chat', 'question', 'change']);
});

test('finds every planted deadline among 40,000 messages, quickly', () => {
  const { messages, truth } = bigChat(40000);
  const t = Date.now();
  const { items } = extract(messages);
  const took = Date.now() - t;
  const wrong = truth.filter((x) => { const it = items.find((i) => i.title === x.name); return !it || dayKey(it.due) !== dayKey(x.due) || (it.history.length > 0) !== x.changed; });
  assert.deepEqual(wrong, []);
  assert.equal(items.length, truth.length, 'nothing extra');
  assert.ok(took < 15000, `took ${took} ms`);
});

test('a time range starts at its first time, even when only the end says am or pm', () => {
  const clock = (d) => (d ? `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` : '');
  for (const [said, from, to] of [
    ['OS quiz on 28/12, 4.00-5.00pm', '16:00', '17:00'], ['OS quiz on 28/12 from 4-5 pm', '16:00', '17:00'], ['OS quiz on 28/12 from 4.00 to 5.00 pm', '16:00', '17:00'],
    ['OS quiz on 28/12 11.30-12.30 pm', '11:30', '12:30'], ['OS quiz on 28/12, 11-1 pm', '11:00', '13:00'], ['OS quiz on 28/12, 11-12 am', '11:00', '12:00'], ['OS lab exam on 28/12, 9-12 noon', '9:00', '12:00'],
    ['OS quiz on 28/12, 12-1 pm', '12:00', '13:00'], ['OS quiz on 28/12, 9.30 am - 12.30 pm', '9:30', '12:30'], ['OS quiz on 28/12, 4:00-5:00', '16:00', '17:00'],
    ['OS quiz on 28/12 - 4 pm', '16:00', ''], ['OS quiz on Dec 28 - 4 pm', '16:00', ''], ['OS quiz 2 - 4 pm on 28/12', '16:00', ''],
    ['Fee counter open on 28/12, 10-4 pm', '16:00', ''], // the last moment to pay, not the first
  ]) {
    const [it] = read(`CR: ${said}`).items;
    assert.deepEqual([clock(it?.due), clock(it?.until)], [from, to], said);
  }
});
