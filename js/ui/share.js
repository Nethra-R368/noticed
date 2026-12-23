// The window where the class rep makes the link. Nothing goes in without being shown first.
import { $, esc, plural, store, copyText } from './dom.js';
import { toLink, fromLink, qrLink, forSharing, cleanTitle, newId, whatChanged } from '../core/board.js';
import { qrSVG } from '../core/qr.js';
import { day, when, groupMessage, forWhom, sentence } from '../core/say.js';

const HOME = () => location.href.replace(/[?#].*$/, '').replace(/index\.html$/, '');

// Says what is different between two lists, one line for each thing.
export function changeLines(changes, now) {
  return changes.map(({ kind, item, from, fromTime }) => {
    if (kind === 'new') return `New: ${sentence(item, now, { short: true })}`;
    if (kind === 'cancelled') return `${item.title}${from || item.due ? ` (${day(from || item.due)})` : ''} is cancelled.`;
    if (kind === 'waiting') return `${item.title} is postponed. No new date yet.`;
    if (kind === 'place') return `${item.title} is now in ${item.place}.`;
    if (kind === 'gone') return `${item.title} is no longer on the list.`;
    return `${item.title} moved from ${when(from, kind === 'time' && fromTime)} to ${when(item.due, item.hasTime)}.`;
  });
}

export async function openShare({ items, messages, now, group, sample, wrong }) {
  const dialog = $('dialog');
  const people = [...new Set(messages.map((m) => m.sender))];
  const saved = store.get('mine', {})[group.key] || {};
  const rows = forSharing(items, now).filter((it) => it.status !== 'cancelled' || !it.noDate).map((it) => ({ it, title: cleanTitle(it.title, people), on: !it.doubt?.cancelled && !wrong.has(it.key) && (it.official || it.status === 'off'), why: [wrong.has(it.key) ? 'marked wrong' : it.official ? '' : 'classmate said it', { cancelled: 'cancelled', moved: 'postponed' }[it.status], forWhom(it.audience)].filter(Boolean).join(', ') }));
  const board = { id: saved.id || newId(), name: saved.name || group.name || '', made: now, messages: messages.length };
  let link = '', changes = [];
  const before = saved.link ? await fromLink(saved.link).catch(() => null) : null;
  const picked = () => rows.filter((r) => r.on).map((r) => ({ ...r.it, title: r.title }));

  dialog.innerHTML = `<div class="dlg">
    <div class="dlg-top"><h2 id="dialog-title">One link for the whole class</h2><button class="x" type="button" data-do="close" aria-label="Close">✕</button></div>
    <div class="dlg-cols">
      <div class="dlg-left">
        <label>Class name<input id="s-name" maxlength="60" placeholder="CSE B, 3rd year" value="${esc(board.name)}"></label>
        <div class="dlg-row"><button class="btn main" type="button" data-do="copy">Copy the link</button><button class="btn" type="button" data-do="send" ${navigator.share ? '' : 'hidden'}>Send it</button><button class="btn" type="button" data-do="group">Copy a message for the group</button></div>
        <div class="dlg-row" id="s-diff" hidden><button class="btn" type="button" data-do="diff"></button></div>
        <p id="s-did" role="status" class="quiet"></p>
      </div>
      <div class="qr"><button type="button" data-do="big" aria-label="Show the QR code large" id="s-qr"></button><p class="quiet">Scan it with a phone camera. Tap it to fill the screen, for a projector.</p><button class="btn small" type="button" data-do="print">Print a notice</button></div>
    </div>
    <div>
      <h3 id="s-count"></h3>
      <p class="quiet">This is all the link holds. Names of people in the chat, phone numbers and web addresses are taken out of the titles. Untick or reword anything.</p>
      <ul class="pickitems">${rows.map((r, i) => `<li class="${r.on ? '' : 'out'}"><input type="checkbox" data-i="${i}" ${r.on ? 'checked' : ''} aria-label="Include ${esc(r.title)}"><small>${r.it.noDate ? 'No date' : day(r.it.due)}</small><input data-t="${i}" value="${esc(r.title)}" maxlength="140" aria-label="Title">${r.why ? `<small class="why">${esc(r.why)}</small>` : ''}</li>`).join('')}</ul>
    </div>
  </div>`;

  const did = (t) => { $('s-did').textContent = t; };
  let turn = 0;
  async function build() {
    const mine = ++turn;
    board.name = $('s-name').value.trim();
    const list = picked();
    const next = await toLink({ ...board, items: list }, HOME());
    if (mine !== turn) return;
    link = next;
    $('s-count').textContent = `${plural(list.length, 'thing')} in the link`;
    const svg = qrSVG(qrLink(link), { label: 'QR code of the class link' });
    $('s-qr').innerHTML = svg || '';
    $('s-qr').parentElement.hidden = !svg;
    changes = before ? whatChanged(before, await fromLink(link)) : [];
    $('s-diff').hidden = !changes.length;
    if (changes.length) $('s-diff').firstElementChild.textContent = `Copy only what changed since ${day(before.made)} (${changes.length})`;
  }
  // The class keeps one id, so the next link can tell classmates what changed since this one
  const keep = () => { if (!sample) store.set('mine', { ...store.get('mine', {}), [group.key]: { id: board.id, name: board.name, link } }); };

  dialog.oninput = (e) => {
    const { i, t } = e.target.dataset;
    if (i !== undefined) { rows[i].on = e.target.checked; e.target.closest('li').classList.toggle('out', !e.target.checked); }
    if (t !== undefined) rows[t].title = e.target.value.trim() || 'Something is due';
    did('');
    build();
  };
  dialog.onclick = async (e) => {
    const act = e.target === dialog ? 'close' : e.target.closest('[data-do]')?.dataset.do;
    if (!act) return;
    if (act === 'close') { dialog.close(); return; }
    if (act === 'back') { dialog.querySelector('.bigqr').remove(); dialog.querySelector('.dlg').hidden = false; return; }
    const ok = async (text, yes) => {
      if (await copyText(text)) { did(yes); return; }
      $('s-did').innerHTML = `Copying is blocked here. Select this and copy it: <textarea rows="4" readonly>${esc(text)}</textarea>`;
      $('s-did').lastElementChild.select();
    };
    if (act === 'copy') { await ok(link, `Copied. Paste it in the group. It is ${link.length} characters long and holds the whole list.`); keep(); }
    if (act === 'group') { await ok(groupMessage(picked(), { now, name: board.name, link }), 'Copied. Paste it in the group.'); keep(); }
    if (act === 'diff') { await ok([`*${board.name || 'Our class'}: changed since ${day(before.made)}*`, ...changeLines(changes, now).map((l) => `• ${l}`), `The whole list: ${link}`].join('\n'), 'Copied. Paste it in the group.'); keep(); }
    if (act === 'send') { try { await navigator.share({ title: `${board.name || 'Our class'}: what is due`, url: link }); keep(); } catch { /* closed by the person */ } }
    if (act === 'big') {
      dialog.querySelector('.dlg').hidden = true;
      dialog.insertAdjacentHTML('beforeend', `<div class="bigqr">${$('s-qr').innerHTML}<strong>${esc(board.name || 'Class list')}: scan for the dates</strong><button class="btn" type="button" data-do="back">Back</button></div>`);
      keep();
    }
    if (act === 'print') { poster(board, picked(), link, now); keep(); }
  };
  await build();
  dialog.showModal();
  return dialog;
}

// A notice for the classroom door
function poster(board, items, link, now) {
  const list = items.filter((it) => it.status === 'open' && !it.noDate), fits = 18;
  $('poster').innerHTML = `<h1>${esc(board.name || 'Our class')}: what is due</h1>
    <div class="cols"><ul>${list.slice(0, fits).map((it) => `<li><b>${when(it.due, it.hasTime)}</b><span>${esc(it.title)}${forWhom(it.audience) ? ` (${esc(forWhom(it.audience))})` : ''}</span></li>`).join('')}${list.length > fits ? `<li><b>And ${list.length - fits} more</b><span>Scan the code</span></li>` : ''}</ul>
    <div>${qrSVG(qrLink(link))}<p>Scan to get this list on your phone and add it to your calendar. No app, no login.</p></div></div>
    <p class="tiny">Made on ${day(now)} with Noticed. Dates can change: check with the class rep.</p>`;
  document.body.classList.add('poster');
  window.addEventListener('afterprint', () => document.body.classList.remove('poster'), { once: true });
  window.print();
}
