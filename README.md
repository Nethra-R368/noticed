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
- `js/core/extract.js` turns sentences into tasks, merges repeats, and matches a change to the task it is about (by subject such as DBMS, by object such as "quiz", and by the old date when it says "not 2nd").
- `js/core/ics.js` builds the calendar file.

## Measured results

The right answers for each test chat were written down **before** scoring. The baseline is what a plain date search does: every message with a written date becomes a task.

| Chat | Noticed | Baseline |
|---|---|---|
| Development chat (`sample/class-group.txt`, 32 messages, 11 tasks). The rules were tuned on it. | 11 of 11 right, 0 wrong or extra | 6 of 11 right, 3 wrong or extra |
| Held-out chat (`sample/held-out.txt`, 22 messages, 8 tasks). Written after the rules were frozen (commit `9f8539d`), scored once. | **6 of 8 right, 2 wrong or extra** | 4 of 8 right, 2 wrong or extra |

On the held-out chat Noticed got two wrong:

- "next Monday", said on a Sunday: it chose the next day; most people would mean the week after. It does flag this item and show the other date.
- "Bring calculator for the DSP test" did not move when the test was moved to Friday.

**Limits.** Both chats are made up, and they were written by the same AI assistant that wrote the code, so these are first checks, not proof. No real class group has been tested yet. English only for now.

Run `node eval/score.mjs` to repeat the scoring, and `node --test test/*.test.mjs` for the tests.

## Next

- Test on real exported class groups (with the members' permission), scored by a student who did not write the rules.
- Move related reminders ("bring calculator") together with the event they belong to.
- Tamil and Hindi date words; Hinglish ("kal tak submit karna").
- Open straight from WhatsApp's share menu on Android.

## Built for

CosmoHacks 2026–27, theme "Tech for Student & Community Life". Built from 22 December 2026, inside the build window. Most of the code was written by an AI coding assistant working from my direction.

MIT licence.
