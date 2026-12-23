// Ties the page together: opening a chat, showing the list, and opening a class link.
import { $, esc, plural, store, copyText, download } from './ui/dom.js';
import { chatMap, stamp } from './ui/map.js';
import { listHTML, sortItems, isAhead, choices } from './ui/list.js';
import { openShare, changeLines } from './ui/share.js';
import { extract, appliesTo } from './core/extract.js';
import { ask } from './core/ask.js';
import { toICS } from './core/ics.js';
import { fromLink, isBoardLink, plainLink, whatChanged } from './core/board.js';
import { day, when, away, sentence, groupMessage, forWhom, firstDate, offName, VERB } from './core/say.js';
import { at0 } from './core/dates.js';

const EMPTY = { messages: [], items: [], marks: [], stats: {}, now: new Date(), group: { key: '', name: '' }, sample: false, link: '', board: null };
let state = { ...EMPTY };
let sampleRead = null;
const done = new Set(store.get('done', []));
const hidden = new Set(store.get('hidden', []));
const wrong = new Set();
const me = store.get('me', {});
const maker = () => document.body.dataset.view === 'maker';
const view = () => ({ now: state.now, me, done, hidden, maker: maker() });

// ---------- reading, away from the page so that scrolling stays smooth ----------
let worker = null, jobs = new Map(), count = 0;
function readChat(job) {
  const here = () => import('./worker.js').then((m) => m.readChats(job));
  if (worker === false || typeof Worker !== 'function') return here();
  return new Promise((ok, no) => {
    try {
      worker ||= Object.assign(new Worker('js/worker.js', { type: 'module' }), {
        onmessage: ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); if (data.error) j?.no(new Error(data.error)); else j?.ok(data.result); },
        onerror: () => { worker = false; for (const j of jobs.values()) j.here().then(j.ok, j.no); jobs.clear(); }, // older browsers
      });
      const id = ++count;
      jobs.set(id, { ok, no, here });
      worker.postMessage({ id, job });
    } catch { worker = false; here().then(ok, no); }
  });
}
const officialNames = () => store.get('official', '').split(',').map((s) => s.trim()).filter(Boolean);

async function open(job, about) {
  problem('');
  document.body.classList.add('busy');
  $('busy').textContent = 'Reading…';
  try {
    const result = await readChat({ ...job, official: officialNames() });
    if (!result.messages.length) throw new Error('No messages found. Is this a WhatsApp “Export chat” file?');
    showChat(result, about);
  } catch (e) { problem(e.message || 'This file could not be read.'); } finally { document.body.classList.remove('busy'); $('busy').textContent = ''; }
}
function problem(text) { $('problem').textContent = text; $('problem').hidden = !text; if (text) { setView('home'); $('problem').scrollIntoView({ block: 'center' }); } }

// WhatsApp names the file after the group: "WhatsApp Chat with CSE B.txt"
const groupName = (files) => files.map((f) => f.name.replace(/\.(txt|zip)$/i, '').replace(/^WhatsApp Chat(?: with| -)?\s*/i, '').replace(/\s*\(\d+\)$/, '').replace(/^_chat$/, '').trim()).filter(Boolean).join(' and ').slice(0, 60);
function openFiles(list) {
  const files = [...list].filter((f) => /\.(txt|zip)$/i.test(f.name) || /text|zip/.test(f.type));
  if (!files.length) { problem('Choose the .txt or .zip file that WhatsApp makes with “Export chat”.'); return; }
  const name = groupName(files);
  open({ files }, { now: new Date(), group: { key: name || 'chat', name }, sample: false });
}

// ---------- views ----------
function setView(name) { document.body.dataset.view = name; }
let pushed = false;
function showChat(result, about) {
  state = { ...EMPTY, ...result, ...about };
  wrong.clear();
  setView('maker');
  $('map-figure').hidden = false;
  if (!isMade()) { history[pushed ? 'replaceState' : 'pushState']({ list: true }, '', '#list'); pushed = true; }
  map.set(result);
  draw();
  window.scrollTo(0, 0);
  $('count').focus({ preventScroll: true });
}
const isMade = () => location.hash === '#list';

async function showLink(link) {
  try {
    const board = await fromLink(link);
    const seen = store.get('boards', {})[board.id];
    const before = seen?.link && seen.link !== link ? await fromLink(seen.link).catch(() => null) : null;
    state = { ...EMPTY, items: board.items, stats: { messages: board.messages }, now: new Date(), group: { key: board.id, name: board.name }, link, board, before, seenAt: seen?.at ? new Date(seen.at) : null };
    setView('class');
    draw();
    news();
    if (!before || before.made <= board.made) store.set('boards', { ...store.get('boards', {}), [board.id]: { link, name: board.name, at: Date.now(), made: +board.made } });
    window.scrollTo(0, 0);
  } catch (e) { history.replaceState(null, '', location.pathname); goHome(); problem(e.message); }
}

function goHome() {
  setView('home');
  document.title = 'Noticed: your class group\'s deadlines, in one link';
  if (sampleRead) { map.set(sampleRead); $('map-note').textContent = `A made-up class group. ${plural(sampleRead.messages.length, 'line')}, one for each message.`; }
  const boards = Object.entries(store.get('boards', {})).sort((a, b) => b[1].at - a[1].at);
  $('resume').hidden = !boards.length;
  if (boards.length) $('resume').innerHTML = `Your class list: <a href="${esc(boards[0][1].link)}">${esc(boards[0][1].name || 'open it')}</a>, made ${day(new Date(boards[0][1].made))}`;
}

// ---------- drawing a board ----------
const upper = (s) => s[0].toUpperCase() + s.slice(1);
function draw() {
  const { items, stats, now, sample, board, group } = state;
  const v = view(), g = sortItems(items, v);
  const ahead = g.ahead.filter((i) => i.status === 'open');
  const things = `<span class="hl">${plural(ahead.length, 'thing')} still ahead.</span>`;
  if (board) {
    $('crumb').innerHTML = `<span>Made on ${stamp(board.made)}${board.messages ? `, from ${plural(board.messages, 'message')} in the class group` : ''}.</span>`;
    $('count').innerHTML = `${esc(board.name || 'Your class')}:<br>${ahead.length ? things : 'nothing left.'}`;
    const next = ahead[0];
    $('count2').textContent = next ? `Next: ${sentence(next, now, { short: true }).replace(/\.$/, '')} (${away(next.due, now)}).` : 'Everything on this list is done, past or meant for someone else.';
    document.title = `${board.name || 'Class list'} · Noticed`;
  } else {
    $('crumb').innerHTML = `<button class="link" type="button" id="again">← Open another chat</button><span>${sample ? `This class is made up. It is shown as if today were ${day(now)}.` : `${esc(group.name || 'Your chat')}, read on this device. Close the page and it is gone.`}</span>`;
    $('count').innerHTML = `${plural(stats.messages, 'message')}.<br>${ahead.length ? things : 'Nothing still ahead.'}`;
    const said = [];
    if (stats.changes) said.push(`${plural(stats.changes, 'date')} changed after being announced`);
    if (stats.cancelled) said.push(`${plural(stats.cancelled, 'thing was', 'things were')} cancelled`);
    let text = said.length ? `${upper(said.join(', and '))}.` : '';
    if (stats.questions) text += ` People asked for a date ${stats.questions === 1 ? 'once' : `${stats.questions} times`}. ${stats.answered === stats.questions ? (stats.answered === 1 ? 'The answer was' : 'Every time, the answer was') : `${stats.answered} of those times the answer was`} already in the group.`;
    if (!ahead.length && stats.to) text += ` The last message here is from ${day(stats.to)}.`;
    $('count2').textContent = text.trim();
    $('map-note').textContent = `One line for each message, ${day(stats.from)} to ${day(stats.to)}. Point at a coloured one to read it.`;
    document.title = `${group.name || 'Your chat'} · Noticed`;
  }
  const folds = new Set([...document.querySelectorAll('[data-fold][open]')].map((d) => d.dataset.fold));
  $('list').innerHTML = listHTML(items, v, folds);
  const picks = choices(items, v);
  $('me').hidden = !picks.length;
  $('pick').innerHTML = picks.map((c) => `<button type="button" data-k="${c.key}" data-v="${esc(c.value)}" aria-pressed="${me[c.key] === c.value}">${esc(c.label)}</button>`).join('');
}

// What changed since this person last opened the class list
function news() {
  const { before, board, now, seenAt } = state, box = $('news');
  const old = (now - board.made) / 86400000;
  let html = '', kind = 'calm';
  if (before && before.made > board.made) { kind = 'warn'; html = `<h2>This is an older list</h2><p>You already opened a newer one, made on ${stamp(before.made)}.</p><a class="btn small" href="${esc(store.get('boards', {})[board.id].link)}">Open the newer list</a>`; } else if (before) {
    const lines = changeLines(whatChanged(before, board).filter((c) => c.kind === 'gone' || isAhead(c.item, now)), now);
    const since = seenAt ? ` since you looked on ${day(seenAt)}` : '';
    if (lines.length) { kind = ''; html = `<h2>${plural(lines.length, 'change')}${since}</h2><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`; } else html = `<p>Nothing has changed${since}.</p>`;
  } else if (old > 7) { kind = 'warn'; html = `<h2>This list is ${Math.round(old)} days old</h2><p>Dates may have changed. Ask your class rep for a new link.</p>`; }
  box.className = `notice only-class news ${kind}`;
  box.innerHTML = html;
  box.hidden = !html;
}

// The side column stays in view while the list scrolls. A column taller than the window stops at its last line, not its first.
const side = document.querySelector('.side');
const holdSide = () => side.style.setProperty('--hold', `${Math.min(20, innerHeight - side.offsetHeight - 20)}px`);
new ResizeObserver(holdSide).observe(side);
addEventListener('resize', holdSide);

// ---------- the map ----------
const map = chatMap($('map'), $('tip'), {
  onPick(item) { if (document.body.dataset.view === 'home') showSample(); jump(item.key); },
  say(m, mark) {
    const b = document.createElement('b'), small = document.createElement('small'), p = document.createElement('span');
    b.textContent = m.sender; small.textContent = stamp(m.at);
    p.textContent = m.text.length > 170 ? `${m.text.slice(0, 170)}…` : m.text;
    const out = [b, small, document.createElement('br'), p];
    const it = mark.item;
    const did = mark.role === 'question' ? (it ? `Already answered: ${it.title}` : 'Asks for a date') : !it ? '' : mark.role === 'change' ? `Changed: ${it.title}` : mark.role === 'task' ? (it.status === 'off' ? offName(it) : `Found: ${it.title}`) : `Said again: ${it.title}`;
    if (did) { const d = document.createElement('span'); d.className = `did hl ${mark.role === 'change' ? 'pink' : mark.role === 'question' ? 'blue' : ''}`; d.textContent = did; out.push(document.createElement('br'), d); }
    return out;
  },
});
function jump(key) {
  const li = document.getElementById(`it-${key}`);
  if (!li) return;
  li.closest('details.fold')?.setAttribute('open', '');
  li.scrollIntoView({ block: 'center' });
  li.classList.remove('flash'); void li.offsetWidth; li.classList.add('flash');
}

// ---------- the sample class ----------
const sampleAbout = (r) => ({ now: new Date(+r.messages[r.messages.length - 1].at + 18 * 60000), group: { key: 'sample', name: 'CSE B, 3rd year (made up)' }, sample: true });
async function loadSample() {
  if (!sampleRead) { const text = await (await fetch('sample/cse-b.txt')).text(); sampleRead = await readChat({ text }); }
  return sampleRead;
}
async function showSample() { try { const r = await loadSample(); showChat(r, sampleAbout(r)); } catch { problem('The sample could not be loaded. Check your connection.'); } }

// ---------- buttons ----------
$('file').addEventListener('change', (e) => { if (e.target.files.length) openFiles(e.target.files); e.target.value = ''; });
$('sample').addEventListener('click', showSample);
$('read').addEventListener('click', () => open({ text: $('paste').value }, { now: new Date(), group: { key: 'pasted', name: '' }, sample: false }));
addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); document.body.classList.add('dropping'); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
addEventListener('drop', (e) => { document.body.classList.remove('dropping'); if (e.dataTransfer?.files.length) { e.preventDefault(); openFiles(e.dataTransfer.files); } });
$('home').addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); history.pushState(null, '', location.pathname); pushed = false; state = { ...EMPTY }; goHome(); window.scrollTo(0, 0); });
$('crumb').addEventListener('click', (e) => { if (e.target.id === 'again') $('home').click(); });
$('own').addEventListener('click', () => $('home').click());

$('list').addEventListener('click', async (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  const key = e.target.closest('[data-key]').dataset.key, it = state.items.find((x) => x.key === key);
  if (act === 'wrong') { const ok = await copyText(`The class list says: ${sentence(it, state.now, { short: true })} I think that is wrong. Can someone check?`); e.target.textContent = ok ? 'Copied. Paste it in the group' : 'Tell your class rep'; return; }
  const set = act === 'done' ? done : hidden;
  if (set.has(key)) set.delete(key); else set.add(key);
  store.set(act === 'done' ? 'done' : 'hidden', [...set].slice(-800));
  draw();
});

$('pick').addEventListener('click', (e) => {
  const { k, v } = e.target.dataset;
  if (!k) return;
  me[k] = me[k] === v ? '' : v;
  store.set('me', me);
  draw();
  $('pick').querySelector(`[data-k="${k}"][data-v="${CSS.escape(v)}"]`)?.focus();
});
$('official').value = store.get('official', '');
$('official').addEventListener('change', async () => {
  store.set('official', $('official').value);
  const r = await readChat({ messages: state.messages, official: officialNames() });
  state = { ...state, ...r }; map.set(r); draw();
});

// ---------- the ask box ----------
function answer(question) {
  const { items, now } = state, box = $('answer');
  let r = ask(question, items.filter((it) => appliesTo(it, me) !== 'no'), now);
  if (r.kind === 'none') r = ask(question, items, now); // it may be there, but for another batch
  if (r.kind === 'empty') { box.innerHTML = ''; return; }
  const line = (it) => { const who = forWhom(it.audience); return sentence(it, now, { short: !maker() }) + (who ? ` Only ${who}.` : ''); };
  box.innerHTML = `${r.label ? `<p><b>${esc(r.label)}</b></p>` : ''}${r.kind === 'none' && r.items.length ? '<p>The closest I have:</p>' : ''}${r.items.length ? `<ul>${r.items.map((it) => `<li>${esc(line(it))} <button class="link" type="button" data-go="${esc(it.key)}">Show</button></li>`).join('')}</ul>` : ''}${r.items.length && r.kind !== 'none' ? '<button class="btn small" type="button" data-reply>Copy as a reply</button>' : ''}`;
  box.innerHTML = box.innerHTML.replace(/\bRs (?=\d)/g, 'Rs&nbsp;');
  box.dataset.reply = r.items.map((it) => sentence(it, now, { short: true })).join('\n');
}
$('ask').addEventListener('submit', (e) => { e.preventDefault(); answer($('q').value); });
$('q').addEventListener('input', () => { if (!$('q').value) $('answer').innerHTML = ''; });
$('chips').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') { $('q').value = e.target.textContent; answer(e.target.textContent); } });
$('answer').addEventListener('click', async (e) => {
  if (e.target.dataset.go) jump(e.target.dataset.go);
  if ('reply' in e.target.dataset) e.target.textContent = (await copyText($('answer').dataset.reply)) ? 'Copied' : 'Copying is blocked here';
});

// ---------- taking it along ----------
const kept = () => sortItems(state.items, view()).ahead;
for (const id of ['share', 'share2']) $(id).addEventListener('click', () => openShare({ ...state, wrong }));
function toCalendar() {
  const list = kept().filter((it) => !it.noDate);
  if (!list.length) { $('did').textContent = 'Nothing ahead to add.'; return 'Nothing ahead to add'; }
  download('class-deadlines.ics', toICS(list, { name: state.group.name || 'Class deadlines', link: state.link }), 'text/calendar');
  const off = list.filter((it) => it.status === 'cancelled').length, dates = plural(list.length - off, 'date', 'dates');
  $('did').textContent = `${dates} saved in class-deadlines.ics${off ? `, and ${off} marked as cancelled` : ''}. Open the file to add them, each with a reminder the day before.`;
  return `${dates} saved${off ? `, ${off} cancelled` : ''}. Open the file`;
}
$('ics').addEventListener('click', toCalendar);
$('ics2').addEventListener('click', (e) => { const b = e.target, was = b.textContent; b.textContent = toCalendar(); setTimeout(() => { b.textContent = was; }, 5000); });
$('copy').addEventListener('click', async () => {
  const text = groupMessage(kept(), { now: state.now, name: state.group.name, link: state.link });
  $('did').textContent = (await copyText(text)) ? 'Copied. Paste it anywhere.' : text;
});

// ---------- checking the list ----------
$('check-start').addEventListener('click', () => {
  const list = state.items.filter((it) => it.status !== 'off' && !it.noDate), votes = new Map();
  $('check-start').hidden = true;
  const box = $('check-box');
  box.hidden = false;
  box.innerHTML = `<ul>${list.map((it) => `<li class="judge"><p>${esc(sentence(it, state.now, { short: true }))}</p><span><button class="btn small" type="button" data-k="${esc(it.key)}" data-v="right" aria-pressed="false">Right</button><button class="btn small" type="button" data-k="${esc(it.key)}" data-v="wrong" aria-pressed="false">Wrong</button></span></li>`).join('')}</ul>
    <label class="count">Dates it missed <input id="missed" type="number" min="0" max="99" value="0"></label><p id="score" role="status"></p><button class="btn main" type="button" data-score>Copy the result</button>`;
  const total = () => {
    const right = [...votes.values()].filter((x) => x === 'right').length, bad = votes.size - right, missed = Math.max(0, +$('missed').value || 0);
    return { text: `Noticed on ${state.sample ? 'the made-up sample' : `our class group of ${plural(state.stats.messages, 'message')}`}: ${right} right, ${bad} wrong, ${missed} missed${votes.size < list.length ? `, ${list.length - votes.size} not checked` : ''}.`, any: votes.size > 0 };
  };
  const tell = () => { $('score').textContent = total().any ? total().text : ''; };
  box.onclick = async (e) => {
    const { k, v } = e.target.dataset;
    if (k) { votes.set(k, v); if (v === 'wrong') wrong.add(k); else wrong.delete(k); for (const b of e.target.parentElement.children) b.setAttribute('aria-pressed', b === e.target); tell(); }
    if ('score' in e.target.dataset) e.target.textContent = (await copyText(total().text)) ? 'Copied' : 'Copying is blocked here';
  };
  box.oninput = tell;
});

// ---------- "try to confuse it" ----------
function tryOut() {
  const text = $('try').value.trim(), now = new Date(), box = $('tried');
  if (!text) { box.innerHTML = ''; return; }
  const { items, marks } = extract([{ at: now, sender: 'Class rep (CR)', text }]);
  if (!items.length) { box.innerHTML = `<p>${marks[0].role === 'question' || /\?\s*$/.test(text) ? '<span class="hl blue">A question.</span> It does not go on the list.' : '<b>Not on the list.</b> No date to act on here.'}</p>`; return; }
  box.innerHTML = items.map((it) => {
    const who = forWhom(it.audience), verb = ['attend', 'do', 'off'].includes(it.action) ? '' : `${VERB[it.action]} `;
    return `<p>${it.status === 'cancelled' ? `<span class="hl pink">Cancelled</span> ${esc(it.title)}, ${day(it.due)}` : it.status === 'moved' ? `<span class="hl pink">Postponed</span> ${esc(it.title)}` : `<span class="hl">${when(it.due, it.hasTime)}</span> ${verb}${esc(it.status === 'off' ? `${offName(it)}${it.end ? ` till ${day(it.end)}` : ''}` : verb ? it.title.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()) : it.title)}`}${who ? `, only ${esc(who).replace(/ (?=\S+$)/, '\u00a0')}` : ''}${it.amount ? `, Rs ${it.amount}` : ''}</p>`;
  }).join('') + `<p class="quiet">Read as if your class rep sent it now, ${stamp(now)}.</p>`;
}
$('try').addEventListener('input', tryOut);
$('tries').addEventListener('click', (e) => { if (e.target.tagName === 'BUTTON') { $('try').value = e.target.textContent; tryOut(); } });

// ---------- start ----------
// Counts requests to any other site since the page opened. The page's own rules block them, so this stays at zero.
const outside = new Set();
const seeNet = (list) => { for (const x of list) if (/^https?:/.test(x.name) && new URL(x.name).origin !== location.origin) outside.add(x.name); $('net').textContent = `Requests to other sites since you opened it: ${outside.size}.`; };
seeNet(performance.getEntriesByType('resource'));
try { new PerformanceObserver((l) => seeNet(l.getEntries())).observe({ type: 'resource' }); } catch { /* the first count stays */ }

async function route() {
  if (isBoardLink(location.hash)) {
    const link = plainLink(location.href); // a scanned link is a long number: show the short one
    if (link !== location.href) history.replaceState(null, '', link);
    await showLink(link);
    return;
  }
  if (isMade() && state.messages.length) { setView('maker'); map.set(state); draw(); return; }
  if (isMade()) history.replaceState(null, '', location.pathname);
  pushed = false;
  if (!location.hash || document.body.dataset.view !== 'home') goHome();
}
addEventListener('popstate', route);
addEventListener('hashchange', () => { if (isBoardLink(location.hash)) route(); });

// Chats sent from Android's share menu wait in this phone's storage until the page picks them up
async function pickUpShared() {
  const box = await caches.open('noticed-shared'), keys = await box.keys(), files = [];
  for (const k of keys) { const r = await box.match(k); files.push(new File([await r.blob()], decodeURIComponent(r.headers.get('x-name') || 'chat.txt'))); }
  await caches.delete('noticed-shared');
  history.replaceState(null, '', location.pathname);
  if (files.length) openFiles(files); else problem('Nothing arrived from the share menu. Open the file here instead.');
}

tryOut();
route();
if (new URLSearchParams(location.search).has('shared') && 'caches' in window) pickUpShared();
loadSample().then(() => { if (document.body.dataset.view === 'home') goHome(); }, () => { $('map-figure').hidden = document.body.dataset.view === 'home'; });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
