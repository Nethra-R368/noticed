// One message at a time, the way class reps really write, and what should be on the list afterwards.
// "A => B" is a second message sent an hour later. Said on Wednesday 16 December 2026 at 10 am.
import test from 'node:test';
import assert from 'node:assert/strict';
import { extract } from '../js/core/extract.js';
import { sentence } from '../js/core/say.js';

const START = new Date(2026, 11, 16, 10, 0);
const read = (sender, said) => extract(said.split(' => ').map((text, i) => ({ at: new Date(+START + i * 3600000), sender, text })))
  .items.map((it) => sentence(it, START, { short: true })).join(' ') || 'nothing';

const FROM_THE_CLASS_REP = {
  'due dates': [
    ['Last date to submit DAA assignment 2 is 22nd December', 'DAA assignment 2 is due Tue 22 Dec.'],
    ['Kindly submit your internship completion certificates on or before 28.12.2026', 'Internship completion certificates are due Mon 28 Dec.'],
    ['Submit the lab manual by tmrw evening', 'Lab manual is due Thu 17 Dec.'],
    ["Those who haven't submitted CN record submit it by tomorrow 12 noon", 'CN record is due Thu 17 Dec, 12 pm.'],
    ['Students are informed to pay the exam fees of Rs.2150/- on or before 23/12/2026. Fine of Rs.100 after that', 'Exam fees are due Wed 23 Dec. Rs 2,150, late fee Rs 100.'],
    ['Google form for elective selection closes tonight 11:59 pm', 'Google form for elective selection is open till Wed 16 Dec, midnight.'],
    ['Elective registration opens on 18 Dec and closes on 22 Dec', 'Elective registration is open till Tue 22 Dec.'],
    ['Fill this form before EOD', 'Form is open till Wed 16 Dec, midnight.'],
    ['Upload the DS lab observation in Teams by 20/12', 'DS lab observation is due Sun 20 Dec. Place: Teams.'],
    ['No dues form must be collected and submitted in the office by 24th Dec', 'No dues form is due Thu 24 Dec. Place: office.'],
    ['Assignment 3 questions are posted in classroom. Due date: 26th Dec', 'Assignment 3 is due Sat 26 Dec.'],
    ['Today is the last day to pay bus fees', 'Bus fees are due Wed 16 Dec.'],
    ['EVS assignment to be written in 10 pages, submit within 3 days', 'EVS assignment is due Sat 19 Dec.'],
    ['Submit resume to placement cell by 5 today', 'Resume to placement cell is due Wed 16 Dec, 5 pm.'],
    ['Project abstract should be mailed to guide by this weekend', 'Project abstract is due Sun 20 Dec.'],
    ['Aadhaar copy to be submitted to Dhanya by 21st', 'Aadhaar copy is due Mon 21 Dec.'],
  ],
  'instructions about things the word list does not know': [
    ['Library books to be returned by 24 Dec', 'Return library books by Thu 24 Dec.'],
    ['Return all library books before 24 Dec to get no dues', 'Return all library books by Thu 24 Dec.'],
    ['Complete the Coursera course before Jan 5', 'Complete the Coursera course by Tue 5 Jan.'],
    ['Complete the Coursera course before Jan 5 => Coursera course deadline extended to 10 Jan', 'Complete the Coursera course by Sun 10 Jan. It was Tue 5 Jan before.'],
    ['Seminar topics to be finalised by 19th', 'Seminar topics are due Sat 19 Dec.'],
  ],
  events: [
    ['Project zeroth review on Monday, 21st December 10 am onwards', 'Project zeroth review is on Mon 21 Dec, 10 am.'],
    ['CAT 2 starts from 4th January', 'CAT 2 is on Mon 4 Jan.'],
    ['Model exam timetable: 28 Dec DBMS, 29 Dec OS, 30 Dec CN', 'DBMS model exam is on Mon 28 Dec. OS model exam is on Tue 29 Dec. CN model exam is on Wed 30 Dec.'],
    ['Lab internal for batch A on 21, batch B on 22', 'Lab internal is on Mon 21 Dec. Lab internal is on Tue 22 Dec.'],
    ['Placement talk on 18 Dec', 'Placement talk is on Fri 18 Dec.'],
    ['Pre-placement talk by Zoho on 18 Dec at 2 pm in the seminar hall', 'Pre-placement talk is on Fri 18 Dec, 2 pm. Place: seminar hall.'],
    ['Symposium on 8th January, participation certificates will be given', 'Symposium is on Fri 8 Jan.'],
    ['Class photo on Friday 11 am, come in formals', 'Class photo is on Fri 18 Dec, 11 am.'],
    ['The Zoho drive is on 22 Dec, report at 8 am in the placement cell', 'Zoho drive is on Tue 22 Dec, 8 am.'],
    ['CN class at 2 today instead of OS', 'CN class is on Wed 16 Dec, 2 pm.'],
    ['Saturday is a working day, Monday order', 'Working day is on Sat 19 Dec.'],
    ['Last working day is 24 Dec', 'Last working day is on Thu 24 Dec.'],
    ['College reopens on 4 Jan', 'College reopens on Mon 4 Jan.'],
  ],
  'days off': [
    ['25th Dec holiday for Christmas', 'No college on Fri 25 Dec.'],
    ['Winter vacation from 25 Dec to 3 Jan', 'No college from Fri 25 Dec to Sun 3 Jan.'],
    ['Classes will be suspended tomorrow due to heavy rain', 'No classes on Thu 17 Dec.'],
    ['All classes are cancelled tomorrow', 'No classes on Thu 17 Dec.'],
  ],
  'postponed or cancelled, with the old day in the same message': [
    ['The guest lecture scheduled for 18 Dec stands postponed', 'Guest lecture is postponed. No new date has been given; it was Fri 18 Dec.'],
    ['The guest lecture scheduled for 18 Dec has been postponed to 21 Dec', 'Guest lecture is on Mon 21 Dec.'],
    ['The workshop on 18 Dec stands rescheduled to 22 Dec', 'Workshop is on Tue 22 Dec.'],
    ['The DBMS test which was to be held on 18 Dec is postponed until further notice', 'DBMS test is postponed. No new date has been given; it was Fri 18 Dec.'],
    ['18 Dec DBMS quiz postponed', 'DBMS quiz is postponed. No new date has been given; it was Fri 18 Dec.'],
    ['DBMS quiz scheduled for 18 Dec will not be conducted', 'DBMS quiz (Fri 18 Dec) is cancelled.'],
    ['There will be no DBMS quiz on 18 Dec', 'DBMS quiz (Fri 18 Dec) is cancelled.'],
    ['DBMS quiz on 18 Dec and OS lab exam on 19 Dec are postponed', 'DBMS quiz is postponed. No new date has been given; it was Fri 18 Dec. OS lab exam is postponed. No new date has been given; it was Sat 19 Dec.'],
    ["Tomorrow's OS class is shifted to 11 am", 'OS class is on Thu 17 Dec, 11 am.'],
  ],
  'changes to something already on the list': [
    ['DBMS quiz on 18 Dec at 2 pm => DBMS quiz on 18 Dec is postponed', 'DBMS quiz is postponed. No new date has been given; it was Fri 18 Dec.'],
    ['DBMS quiz on 18 Dec at 2 pm => DBMS quiz on Friday is moved to Monday', 'DBMS quiz is on Mon 21 Dec, 2 pm. It was Fri 18 Dec before.'],
    ['DBMS quiz on 18 Dec at 2 pm => DBMS quiz on 18 Dec is postponed by 2 days', 'DBMS quiz is on Sun 20 Dec, 2 pm. It was Fri 18 Dec before.'],
    ["DBMS quiz on 18 Dec at 2 pm => Friday's DBMS quiz is shifted to 3 pm", 'DBMS quiz is on Fri 18 Dec, 3 pm.'],
    ["DBMS quiz on 18 Dec at 2 pm => Friday's DBMS quiz is shifted to LH 4", 'DBMS quiz is on Fri 18 Dec, 2 pm. Place: LH 4.'],
    ['DBMS quiz on 18 Dec at 2 pm => DBMS quiz now on 21 Dec, postponed due to the fest on 18 Dec', 'DBMS quiz is on Mon 21 Dec, 2 pm. It was Fri 18 Dec before.'],
    ['DBMS quiz on 18 Dec at 2 pm => DBMS quiz put off to next Monday', 'DBMS quiz is on Mon 21 Dec, 2 pm. It was Fri 18 Dec before.'],
    ['DBMS record due 18 Dec => DBMS record due 18 Dec is extended by 3 days', 'DBMS record is due Mon 21 Dec. It was Fri 18 Dec before.'],
    ['DBMS record due 18 Dec => DBMS record last date 21 Dec, extended', 'DBMS record is due Mon 21 Dec. It was Fri 18 Dec before.'],
  ],
  'nothing to do': [
    ['No need to submit DBMS record tomorrow', 'nothing'], ['No need to bring calculator for the maths exam tomorrow', 'nothing'], ['Those who paid need not pay the exam fee again', 'nothing'],
    ['Last day for paying exam fee was yesterday', 'nothing'], ['Internal marks will be published on 20 Dec', 'nothing'], ['OS class swapped with CN tomorrow', 'nothing'], ['We need to talk on Friday', 'nothing'],
  ],
};
const FROM_A_CLASSMATE = {
  'chatter stays off the list': ["bro today's class was so boring", 'I have an interview on 22nd, pray for me', 'sir said he will upload marks by Monday', 'movie on saturday?', 'who all are coming to the library at 5', 'submitted the record today finally',
    'my laptop service will be done by friday', 'Lets finish the project by Sunday', 'exam on monday aa?', "I'll send notes by tonight"].map((x) => [x, 'nothing']),
  'useful news goes on it': [
    ['guys DBMS assignment last date tomorrow', 'DBMS assignment is due Thu 17 Dec.'], ['sir told quiz on friday', 'Quiz is on Fri 18 Dec.'], ['kal ka class cancel', 'Class (Thu 17 Dec) is cancelled.'], ['naalaiku class illa', 'Class (Thu 17 Dec) is cancelled.'],
  ],
};

for (const [who, groups] of [['Priya (CR)', FROM_THE_CLASS_REP], ['Arjun', FROM_A_CLASSMATE]]) for (const [name, list] of Object.entries(groups)) {
  test(name, () => { assert.deepEqual(list.map(([said]) => `${said} -> ${read(who, said)}`), list.map(([said, want]) => `${said} -> ${want}`)); });
}

test('"no need" puts a warning on the thing it is about', () => {
  const { items } = extract([['DBMS record due 18 Dec', 0], ['No need to submit the DBMS record', 1]].map(([text, i]) => ({ at: new Date(+START + i * 3600000), sender: 'Priya (CR)', text })));
  assert.deepEqual([items.length, items[0].status, items[0].maybe?.quote], [1, 'open', 'No need to submit the DBMS record']);
});
