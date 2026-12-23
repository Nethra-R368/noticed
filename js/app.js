import { parseChat, readZipText } from './core/parse.js';
import { extract, appliesTo } from './core/extract.js';
import { toICS } from './core/ics.js';
import { dayKey, at0 } from './core/dates.js';
import { trail, forWhom } from './core/say.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VERB = { pay: 'Pay', submit: 'Submit', register: 'Register', bring: 'Bring', attend: 'Attend', do: 'Do', off: 'No college' };
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('noticed:' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('noticed:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

let messages = [];
let asOf = new Date();
let result = null;
const notMine = new Set(store.get('notMine', []));
const keyOf = (it) => `${dayKey(it.at)}|${it.by}|${it.title}`;

const fmtDay = (d) => d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtTime = (d) => d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).replace(/\s?([ap])\.?m\.?/i, ' $1m');
const fmtDue = (it) => fmtDay(it.due) + (it.hasTime ? ', ' + fmtTime(it.due) : '');
function fromNow(d) {
  const n = Math.round((at0(d) - at0(asOf)) / 86400000);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

// ---------- profile ----------
const fields = ['year', 'dept', 'section', 'stay', 'official'];
const profile = store.get('profile', {});
for (const f of fields) {
  if (profile[f]) $(f).value = profile[f];
  $(f).addEventListener('change', () => {
    profile[f] = $(f).value.trim();
    store.set('profile', profile);
    if (messages.length) run();
  });
}
const myProfile = () => ({ year: profile.year ? +profile.year : '', dept: (profile.dept || '').toUpperCase(), section: (profile.section || '').toUpperCase(), stay: profile.stay || '' });

// ---------- input ----------
$('file').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const text = /\.zip$/i.test(f.name) || f.type.includes('zip') ? await readZipText(await f.arrayBuffer()) : await f.text();
    load(text, new Date());
  } catch (err) {
    showError(err.message || 'Could not read this file.');
  }
});
$('sample').addEventListener('click', async () => {
  const text = await (await fetch('sample/class-group.txt')).text();
  const msgs = parseChat(text);
  const last = msgs[msgs.length - 1].at;
  load(text, new Date(last.getTime() + 60 * 60000), true);
});
$('read').addEventListener('click', () => load($('paste').value, new Date()));

function showError(msg) {
  $('out').hidden = false;
  $('summary').textContent = msg;
  $('asof').textContent = '';
  $('lists').innerHTML = '';
}

function load(text, when, isSample = false) {
  messages = parseChat(text);
  if (!messages.length) return showError('No messages found. Is this a WhatsApp "Export chat" file?');
  asOf = when;
  $('asof').textContent = isSample
    ? `Sample chat, made up. Shown as if it is ${fmtDay(asOf)}, ${fmtTime(asOf)}.`
    : `Read on this device. "Past" and "next 7 days" are counted from today, ${fmtDay(asOf)}.`;
  run();
  $('out').hidden = false;
  $('out').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- output ----------
function run() {
  result = extract(messages, { official: (profile.official || '').split(',') });
  render();
}

function render() {
  const { items, stats } = result;
  const me = myProfile();
  const open = items.filter((i) => i.status === 'open');
  const changed = items.filter((i) => i.history.length);
  const parts = [`Read ${stats.messages} messages from ${stats.people} people`, `found ${open.length} thing${open.length === 1 ? '' : 's'} to do`];
  if (changed.length) parts.push(`${changed.length} changed later`);
  if (stats.repeats) parts.push(`${stats.repeats} repeat${stats.repeats === 1 ? '' : 's'} merged`);
  if (stats.questions) parts.push(`${stats.questions} question${stats.questions === 1 ? '' : 's'} not counted as tasks`);
  $('summary').textContent = parts.join(', ') + '.';

  const today = at0(asOf);
  const week = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 8);
  const groups = [
    ['Next 7 days', open.filter((i) => i.due >= today && i.due < week)],
    ['Later', open.filter((i) => i.due >= week)],
    ['No college', items.filter((i) => i.status === 'off' && i.due >= today)],
    ['Cancelled or waiting for a new date', items.filter((i) => i.status === 'cancelled' || i.status === 'moved')],
    ['Already past', open.filter((i) => i.due < today)],
  ];
  const byDue = (a, b) => a.due - b.due;
  $('lists').innerHTML = groups.map(([name, list]) => list.length ? `<div class="group"><h3>${name} · ${list.length}</h3>${list.sort(name === 'Already past' ? (a, b) => b.due - a.due : byDue).map((it) => card(it, me)).join('')}</div>` : '').join('')
    || '<p class="empty">No deadlines found in this chat. Rules can miss things, so skim the group too.</p>';

  for (const b of document.querySelectorAll('[data-mine]')) {
    b.addEventListener('click', () => {
      const k = b.dataset.mine;
      notMine.has(k) ? notMine.delete(k) : notMine.add(k);
      store.set('notMine', [...notMine]);
      render();
    });
  }
}

function card(it, me) {
  const k = keyOf(it);
  const applies = appliesTo(it, me);
  const hidden = notMine.has(k);
  const past = it.status === 'open' && it.due < at0(asOf);
  const cls = ['item', it.status === 'cancelled' ? 'cancelled' : '', past ? 'overdue' : '', hidden || applies === 'no' ? 'notme' : ''].join(' ');
  const who = `${esc(it.by)}<span class="badge ${it.official ? 'off' : 'mate'}">${it.official ? 'class rep / staff' : 'classmate'}</span>`;
  const flags = [];
  const aud = forWhom(it.audience);
  if (aud && applies === 'no') flags.push(`Probably not for you: this is for ${esc(aud)}.`);
  else if (aud && applies === 'unknown') flags.push(`Only for ${esc(aud)}. Set your details above to check.`);
  if (it.ambiguous && it.alt) flags.push(`"${esc(it.dateWords)}" could also mean ${fmtDay(it.alt)}. Check with the sender.`);
  if (it.mismatch) flags.push(`The message says ${esc(it.mismatch)}, but that date is not a ${esc(it.mismatch)}. Check with the sender.`);
  if (it.doubt) flags.push(`${esc(it.doubt.by)} later gave another date: ${fmtDay(it.doubt.date)}. Check which is right.`);
  if (it.holiday && it.status === 'open') flags.push('The group says there is no college that day. Check whether this still stands.');
  if (!it.official && it.status === 'open') flags.push('Said by a classmate, not confirmed by the class rep or staff.');
  if (it.repeats > 1) flags.push(`Said ${it.repeats} times${it.sayers.length > 1 ? ' by ' + it.sayers.map(esc).join(', ') : ''}.`);
  const said = trail(it);
  const hist = it.history.map((h, n) => `<li>${esc(said[n])} “${esc(h.quote)}”</li>`).join('');
  const status = it.status === 'cancelled' ? 'Cancelled' : it.status === 'moved' ? 'New date not given' : `${fmtDue(it)} <span class="when">· ${fromNow(it.due)}</span>`;
  return `<article class="${cls}">
    <div class="head"><span class="chip">${VERB[it.action] || 'Do'}</span><span class="due">${status}</span></div>
    <div class="title">${esc(it.title)}</div>
    <div class="meta">From ${who}</div>
    ${flags.map((f) => `<div class="flag">${f}</div>`).join('')}
    ${hist ? `<ul class="hist">${hist}</ul>` : ''}
    <details class="quote"><summary>Show the original message</summary><blockquote>${esc(it.quote)}</blockquote></details>
    ${it.status === 'open' ? `<div class="row"><button class="btn small" data-mine="${esc(k)}">${hidden ? 'Undo: it is for me' : 'Not for me'}</button></div>` : ''}
  </article>`;
}

const kept = () => result.items.filter((i) => i.status === 'open' && !notMine.has(keyOf(i)) && appliesTo(i, myProfile()) !== 'no' && i.due >= at0(asOf));

$('ics').addEventListener('click', () => {
  const list = kept();
  if (!list.length) { $('copied').textContent = 'Nothing upcoming to add.'; return; }
  const url = URL.createObjectURL(new Blob([toICS(list)], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'class-deadlines.ics' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  $('copied').textContent = `${list.length} deadline${list.length === 1 ? '' : 's'} saved. Open the file to add them to your calendar, each with a reminder a day before.`;
});

$('copy').addEventListener('click', async () => {
  const list = kept().sort((a, b) => a.due - b.due);
  const lines = list.map((i) => `• ${fmtDue(i)}: ${VERB[i.action] || 'Do'} – ${i.title}${i.history.length ? ' (changed)' : ''}`);
  const text = `Upcoming deadlines (as of ${fmtDay(asOf)}):\n${lines.join('\n')}\nPlease correct me if anything is wrong.`;
  try { await navigator.clipboard.writeText(text); $('copied').textContent = 'Copied. Paste it into the group.'; }
  catch { $('copied').textContent = text; }
});
$('print').addEventListener('click', () => window.print());

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
