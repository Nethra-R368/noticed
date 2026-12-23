# Noticed

**Every deadline from your class WhatsApp group, as a checklist and a calendar. Nothing leaves your phone.**

Try it: https://nethra-r368.github.io/noticed/ (press "Try a sample class group")

[![test](https://github.com/Nethra-R368/noticed/actions/workflows/test.yml/badge.svg)](https://github.com/Nethra-R368/noticed/actions/workflows/test.yml)

## The problem

In a college class group, the deadline you need is buried among "ok", stickers, cricket plans and five people asking "is it 18th or 19th?". Then it changes: "extended to 21st, same time", "today's quiz is postponed to Tuesday", "correction: 3rd Jan, not 2nd". Miss the update and you submit late, or rush for nothing.

## What it does

Export the group chat from WhatsApp (Without media) and open the file here. Noticed:

- lists everything to **submit, pay, register for, bring or attend**, with the date and time;
- **follows changes**: extensions, postponements, corrections and cancellations move or strike out the original item, and show who changed it and when;
- **skips questions and repeats**: "is it 18th or 19th?" is not a task, and the same notice forwarded twice is one task;
- reads **Tamil and Hindi mixed with English** ("naalaikku kulla", "kal tak");
- understands **"tomorrow", "before Wednesday", "on 28th", "24/12", "EOD"**, and is not fooled by "2nd hour", "3rd years" or "Unit 3-4";
- marks items **meant for someone else** ("3rd years only", "hostellers"), once you set your year and so on, without hiding them;
- shows whether the class rep or staff said it, or a classmate;
- flags anything unclear, such as "next Monday", with the other possible date;
- gives you a **calendar file** (.ics, with a reminder a day before), a **summary to paste back into the group**, or a printout.

Every item keeps the original message one tap away, so you can check it.

## Privacy

The chat is read by this page in your browser. There is no server, no account and no tracking. Your details (year, section) are kept only in this browser. After the first visit it works offline.

## How it is built

Plain JavaScript, no libraries, no AI model. Written rules mean it runs on any phone without internet and never sends messages anywhere.

- `js/core/parse.js` reads Android and iPhone exports, including the iPhone .zip (using the browser's built-in decompression).
- `js/core/dates.js` finds dates and times relative to when each message was sent, in Indian day-month order.
- `js/core/words.js` holds every word it listens for, including the Tamil and Hindi ones.
- `js/core/read.js` works out what one sentence says; `js/core/names.js` gives each task a short name.
- `js/core/extract.js` turns sentences into tasks, merges repeats, and matches a change to the task it is about (by subject such as DBMS, by object such as "quiz", and by the old date when it says "not 2nd").
- `js/core/ics.js` builds the calendar file.

## Measured results

**Real notices the rules had never seen.** Indian college courses on NPTEL keep public archives of every notice sent to students, with real extensions, mistakes and corrections. For each round the rules were frozen in a commit, the right answers were written down by reading the notices and committed, and only then was the reader scored, once. What each round got wrong was then fixed, and the next round used courses that had never been opened.

| Round | Real courses | Noticed, first score | Plain date search |
|---|---|---|---|
| 1 (rules `0a20342`, answers `8dabe84`) | 3 courses, 123 notices | 22 of 31 right, 7 wrong or extra | 27 of 31 right, 14 wrong or extra |
| 2 (rules `0e7ee6a`, answers `d85dd5b`) | 4 courses, 219 notices | 28 of 43 right, 26 wrong or extra | 32 of 43 right, 37 wrong or extra |
| 3 (rules `6c7c527`, answers `b18a4ee`) | 6 courses, 232 notices | **55 of 56 right, 7 wrong or extra** | 50 of 56 right, 44 wrong or extra |

"Right" means the final date after every change. The plain date search turns every message with a written date into a task. After the fixes, all 13 courses score 130 of 130 with nothing extra, but by then the rules had seen them, so round 3 is the fair number.

**False alarms.** On 4,827 ordinary text messages (the [UCI SMS Spam Collection](https://archive.ics.uci.edu/dataset/228), personal messages only), the first version wrongly listed 17 as things to do. This version lists 3.

**Limits.** Course staff write more tidily than classmates do. No real WhatsApp class group has been scored yet. The answers were written by the same AI assistant that wrote the code. The two sample chats are made up.

Repeat it yourself: `node eval/nptel.mjs` (downloads the public pages), `node eval/score.mjs`, `node --test test/*.test.mjs`.

## Built for

CosmoHacks 2026–27, theme "Tech for Student & Community Life". Built from 22 December 2026, inside the build window. Most of the code was written by an AI coding assistant working from my direction.

MIT licence.
