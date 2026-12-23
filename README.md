# Noticed

**Your class group's deadlines, in one link. Nothing leaves your phone.**

Try it: https://nethra-r368.github.io/noticed/ (press "See a sample class")

[![test](https://github.com/Nethra-R368/noticed/actions/workflows/test.yml/badge.svg)](https://github.com/Nethra-R368/noticed/actions/workflows/test.yml)

## The problem

In a college class group, the deadline you need is buried among "ok", stickers, cricket plans and five people asking "is it 18th or 19th?". Then it changes: "extended to 21st, same time", "today's quiz is postponed to Tuesday", "correction: 3rd Jan, not 2nd". Miss the update and you submit late, or rush for nothing.

It happens all the time. In 26 real college courses, **57 of 228 deadlines moved after they were announced**, and 24 of the 26 courses had at least one:

<img src="img/moved.svg" width="697" alt="26 columns, one for each course, and one square for each deadline. 57 of the 228 squares are pink because that deadline moved.">

Each column is a course, each square a deadline, and the pink ones moved. Counted from the public notices of NPTEL courses, 2017 and 2018. 31 of the 57 are dates to register and pay for exams, which NPTEL moved for many courses at once. Of the rest, mostly weekly assignments, 26 of 181 moved.

## What it does

**One person opens the chat.** The class rep exports the group from WhatsApp (without media) and opens the file in Noticed, which:

- lists what there is to **submit, pay, register for, bring or attend**, day by day;
- **follows changes**: extensions, postponements, corrections and cancellations move or strike out the original line, and show who changed it and when;
- skips questions, gossip and repeats, and reads **Tamil and Hindi mixed with English** ("naalaikku kulla", "kal tak");
- draws the whole chat as a **map**, one thin line for each message, with a curve from each announcement to its change;
- flags anything unclear, such as "next Monday", with the other possible date, and marks what only a classmate said.

**Everyone gets one link.** The list itself is packed inside the link, so there is no server, account or app:

- 17 deadlines take about 670 characters. The part of a link after `#` is never sent to a website.
- Names of people in the chat, phone numbers and web addresses are taken out of the titles, and the rep sees and can reword every line before it goes in. No messages are included.
- Classmates pick their batch or hostel, tick things off, ask "fees?" or "what changed?", and add the dates to their calendar.
- When the rep makes a new link, each classmate sees **what changed since they last looked**. A date that moves keeps the same calendar id, so calendar apps can update the entry instead of adding a second one.
- For the classroom there is a full-screen **QR code** and a one-page notice to print.

## Privacy

The chat is read by the page, in your browser. There is no server, no account and no tracking. The page's own security rules make the browser block requests to every other site, and a test checks that in a real browser. After the first visit it works offline.

## How it is built

Plain JavaScript, no libraries, no AI model: about 2,900 lines. Rules run on any phone without internet, and each result can be traced to the message it came from.

| Part | What it does |
|---|---|
| `js/core/parse.js` | Reads Android and iPhone exports, including the iPhone .zip |
| `js/core/dates.js` | Finds dates and times relative to when each message was sent, in Indian day-month order |
| `js/core/words.js` | Every word it listens for, including the Tamil and Hindi ones |
| `js/core/read.js`, `names.js` | What one sentence says, and a short name for the task |
| `js/core/extract.js` | Turns sentences into a list, merges repeats, and matches a change to the thing it is about |
| `js/core/board.js` | Packs a list into a link, checks a link before using it, and compares two lists |
| `js/core/qr.js` | Draws the QR code, with no library |
| `js/core/ask.js`, `say.js`, `ics.js` | Answers questions, writes sentences, builds the calendar file |
| `js/ui/` | The map, the list and the share window |

**A QR code that can be read from further away.** A QR code stores a letter in 8 bits but a digit in 3.3, so the code carries the list as one long number, and the page turns it back into the short link. The sample class went from 89 squares across to 77. In simulated photos (blurred, tilted, noisy) with the code 260 pixels wide, a separate reader (OpenCV) read the new code 16 times out of 16 and the old one 6 times.

## Measured results

**Real notices the rules had never seen.** Indian college courses on NPTEL keep public archives of the notices sent to students, with real extensions, mistakes and corrections. For each round the rules were frozen in a commit, the right answers were written down by reading the notices and committed, and only then was the reader scored, once. What each round got wrong was then fixed, and the next round used courses that had never been opened.

| Round | Real courses | Noticed, first score | Plain date search |
|---|---|---|---|
| 1 (rules `0a20342`, answers `8dabe84`) | 3 courses, 123 notices | 22 of 31 right, 7 wrong or extra | 27 of 31 right, 14 wrong or extra |
| 2 (rules `0e7ee6a`, answers `d85dd5b`) | 4 courses, 219 notices | 28 of 43 right, 26 wrong or extra | 32 of 43 right, 37 wrong or extra |
| 3 (rules `6c7c527`, answers `b18a4ee`) | 6 courses, 232 notices | **55 of 56 right, 7 wrong or extra** | 50 of 56 right, 44 wrong or extra |

"Right" means the final date after every change. A listed line counts for at most one answer, and only if the date and the subject both match. The plain date search turns every message with a written date into a task.

The rules have changed since round 3: they now also read notices that name the old day of something postponed, vacations, one-line timetables and "no need to submit". Today's rules score 130 of 130 on those 13 courses, but they have seen them, so round 3 stays the fair number.

**How the 57 moved deadlines were counted.** `node eval/moved.mjs --list` opens 30 course pages and prints every change. These are all the course pages we opened, with none left out for having few changes; four had no deadlines. Noticed did the counting, and each of the 57 changes was then checked against the notice it came from.

**False alarms.** On 4,827 ordinary text messages (the [UCI SMS Spam Collection](https://archive.ics.uci.edu/dataset/228), personal messages only), the first version wrongly listed 17 as things to do. This version lists 3.

**Speed.** A made-up year of a busy group, 8,652 messages, is read in 1.0 to 1.4 seconds on a laptop.

**Tests.** 96 automated tests, 11 of them in a real Chrome: a class rep makes a link and a classmate opens it, dates change and the second link says so, the internet is cut, a message tries to run code, and the whole page is used from the keyboard.

**Limits.**

- Course staff write more tidily than classmates do, and no real WhatsApp class group has been scored yet. The page has a short check ("Is this list right?") that gives counts only, for anyone willing to try it on theirs.
- The answers were written by the same AI assistant that wrote the code. The two sample chats are made up.
- It reads English with some Tamil and Hindi. Other languages are not covered.
- Opening a chat from Android's share menu is tested by imitating what Android sends, not yet on a real phone.
- A link is a snapshot. When a date changes, the rep sends a new one, and an old list says how old it is.

Repeat it yourself:

- `node --test test/*.test.mjs` runs the tests. The browser ones need Chrome and `npm install --no-save playwright-core`, and are skipped without them.
- `node eval/nptel.mjs` scores the real courses, `node eval/moved.mjs` counts the moved deadlines and `node eval/sms.mjs` counts the false alarms. Each downloads its public pages or messages the first time.
- `node eval/qr_codes.mjs`, then `python eval/qr_photos.py` runs the photo test of the QR code (needs `opencv-python`).
- `node eval/score.mjs` scores the two made-up chats.

## Built for

CosmoHacks 2026–27, theme "Tech for Student & Community Life". Built from 22 December 2026, inside the build window. Most of the code was written by an AI coding assistant working from my direction.

MIT licence. The typeface is [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/) by the Braille Institute, under the SIL Open Font License (`fonts/OFL.txt`).
