// A class board fits inside a link. The list is packed, compressed and placed after the # sign,
// a part that browsers never send to a website. There is no server and nothing to log in to.
// Only what is due goes in: no names, no messages, no phone numbers.
import { at0, sameDay } from './dates.js';

const ACTIONS = ['submit', 'pay', 'register', 'bring', 'attend', 'do', 'off'];
const STATUS = ['open', 'cancelled', 'moved', 'off'];
const KINDS = ['changed', 'cancelled', 'waiting', 'place', 'undone'];
const START = Date.UTC(2020, 0, 1), DAY = 86400000;
const LIMIT = { items: 400, title: 140, text: 60, history: 12 };

// Days are counted on the calendar, not in hours, so a board reads the same in every time zone.
const dayNo = (d) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - START) / DAY);
const minutes = (d) => d.getHours() * 60 + d.getMinutes();
function dateOf(n, min) {
  if (!Number.isInteger(n) || n < 0 || n > 36500) return null;
  const u = new Date(START + n * DAY);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), 0, Number.isInteger(min) && min >= 0 && min < 1440 ? min : 0);
}

const packAudience = (a) => ['year', 'dept', 'section', 'batch', 'stay'].map((k) => [].concat(a?.[k] ?? []).join(',')).join('/').replace(/\/+$/, '');
function readAudience(s) {
  const out = {};
  text(s, 80).split('/').slice(0, 5).forEach((v, i) => {
    const list = v.split(',').map((x) => x.trim().slice(0, 12)).filter(Boolean).map((x) => (i === 0 ? +x : x));
    if (list.length) out[['year', 'dept', 'section', 'batch', 'stay'][i]] = list.length > 1 ? list : list[0];
  });
  return out;
}

// Phone numbers, links and the names of people in the chat are taken out of titles.
export function cleanTitle(title, people = []) {
  let t = title.replace(/https?:\/\/\S+|www\.\S+|\S+@\S+\.\w+/gi, '').replace(/\+?\d[\d\s-]{7,}\d/g, '');
  for (const p of people) {
    const name = p.replace(/\([^)]*\)|[~+\d]/g, ' ').replace(/\b(?:dr|prof|mr|mrs|ms|sir|madam|mam|cr)\b\.?/gi, ' ').trim();
    if (name.length < 3) continue;
    t = t.replace(new RegExp(`(?:\\b(?:dr|prof|mr|mrs|ms)\\b\\.?\\s*)?(?<![\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'giu'), '');
  }
  return t.replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').replace(/^[\s,.:;-]+|[\s,:;-]+$/g, '') || 'Something is due';
}

export function pack({ id, name, made, messages, items }) {
  const base = dayNo(made);
  const rel = (d) => (d ? dayNo(d) - base : null);
  return [2, id, name || '', base, minutes(made), messages || 0, items.map((it) => {
    const extra = {};
    if (it.amount) extra.a = it.amount;
    if (it.lateFee) extra.l = it.lateFee;
    if (it.place) extra.p = it.place;
    if (it.until) extra.u = minutes(it.until);
    if (it.end) extra.e = rel(it.end);
    if (it.alt) extra.o = rel(it.alt);
    if (it.doubt?.date) extra.d = rel(it.doubt.date);
    const flags = (it.official ? 1 : 0) + (it.holiday ? 2 : 0) + (it.mismatch || it.clash ? 4 : 0) + (it.assumedTime ? 8 : 0) + (it.history.some((h) => h.unsure) ? 16 : 0) + (it.asap ? 32 : 0);
    const row = [it.key, ACTIONS.indexOf(it.action) + 10 * STATUS.indexOf(it.status), it.title, it.noDate ? null : rel(it.due), it.hasTime ? minutes(it.due) : '', flags, packAudience(it.audience),
      it.history.map((h) => [KINDS.indexOf(h.kind), rel(h.from), h.from && h.fromTime ? minutes(h.from) : '', rel(h.to), rel(h.at), ...(h.place ? [h.place] : [])]), Object.keys(extra).length ? extra : ''];
    while (row.length && (row[row.length - 1] === '' || (Array.isArray(row[row.length - 1]) && !row[row.length - 1].length))) row.pop();
    return row;
  })];
}

const text = (v, max) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, ' ').slice(0, max);
const money = (v) => (typeof v === 'number' && v > 0 && v < 1e8 ? Math.round(v) : null);

// A link can be typed by anyone, so everything in it is checked before it is used.
export function unpack(data) {
  if (!Array.isArray(data) || data[0] !== 2 || !Array.isArray(data[6])) throw new Error('This link is not a class board.');
  const [, id, name, base, madeMin, messages, rows] = data;
  const made = dateOf(base, madeMin);
  if (!made) throw new Error('This link is damaged.');
  const at = (n, min) => (Number.isInteger(n) ? dateOf(base + n, min) : null);
  const items = rows.slice(0, LIMIT.items).map((r, i) => {
    if (!Array.isArray(r)) return null;
    const [key, code, title, dayRel, min, flags = 0, audience, history, extra] = r;
    const due = at(dayRel, min);
    const status = STATUS[Math.floor(code / 10)] || 'open';
    const action = ACTIONS[code % 10] || 'do';
    if (!due && status !== 'moved' && status !== 'cancelled') return null;
    const x = extra && typeof extra === 'object' ? extra : {};
    return {
      id: i + 1, at: made, key: text(key, 24), action, status, title: text(title, LIMIT.title) || 'Something is due', due, noDate: !due, hasTime: Number.isInteger(min), until: Number.isInteger(x.u) && due ? at(dayRel, x.u) : null, end: at(x.e),
      official: !!(flags & 1), holiday: !!(flags & 2), mismatch: flags & 4 ? true : null, assumedTime: !!(flags & 8), unsure: !!(flags & 16), asap: !!(flags & 32),
      audience: readAudience(audience), amount: money(x.a), lateFee: money(x.l), place: x.p ? text(x.p, LIMIT.text) : null, alt: at(x.o), ambiguous: Number.isInteger(x.o), doubt: Number.isInteger(x.d) ? { date: at(x.d) } : null,
      history: (Array.isArray(history) ? history : []).slice(0, LIMIT.history).filter(Array.isArray).map((h) => ({ kind: KINDS[h[0]] || 'changed', from: at(h[1], h[2]), fromTime: Number.isInteger(h[2]), to: at(h[3], sameNumber(h[3], dayRel) ? min : 0), at: at(h[4]), place: h[5] ? text(h[5], LIMIT.text) : undefined })),
      repeats: 1, asked: 0, sayers: [],
    };
  }).filter(Boolean);
  return { id: text(id, 16), name: text(name, LIMIT.text), made, messages: money(messages) || 0, items };
}
const sameNumber = (a, b) => Number.isInteger(a) && a === b;

// ---------- packing into a link ----------
const to64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const from64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const through = async (bytes, stream, max = Infinity) => {
  const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { reader.cancel(); throw new Error('This link is too large to be a class board.'); }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let k = 0;
  for (const p of parts) { out.set(p, k); k += p.length; }
  return out;
};

export async function toLink(board, address) {
  const raw = new TextEncoder().encode(JSON.stringify(pack(board)));
  const body = typeof CompressionStream === 'function' ? `z${to64(await through(raw, new CompressionStream('deflate-raw')))}` : `p${to64(raw)}`;
  return `${address.replace(/[#?].*$/, '')}#b=${body}`;
}

export const isBoardLink = (hash) => /^#?b=(?:[zp][\w-]+|n\d+)$/.test(hash.replace(/^[^#]*(?=#)/, ''));

// The same link for a QR code. A QR code stores a digit in 3.3 bits and a letter in 8, so the list goes in
// as one long number, and the code needs fewer and larger squares.
export function qrLink(link) {
  const m = /^([^#]*#b=)z([\w-]+)$/.exec(link);
  if (!m) return link;
  const hex = Array.from(from64(m[2]), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${m[1]}n${BigInt(`0x1${hex}`)}`; // the 1 in front keeps any zeros that follow
}
// And back to the short form, for anyone who copies the address after scanning
export function plainLink(link) {
  const m = /^([^#]*#b=)n(\d+)$/.exec(link);
  if (!m || m[2].length > 7100) return link; // more digits than any QR code holds
  const hex = BigInt(m[2]).toString(16);
  if (hex[0] !== '1' || hex.length % 2 === 0) return link;
  return `${m[1]}z${to64(Uint8Array.from(hex.slice(1).match(/../g) || [], (h) => parseInt(h, 16)))}`;
}

export async function fromLink(link) {
  const m = /#?b=([zp])([\w-]+)$/.exec(plainLink(link.trim()));
  if (!m) throw new Error('This link is not a class board.');
  let bytes;
  try { bytes = from64(m[2]); } catch { throw new Error('This link is damaged. Ask for it again.'); }
  if (m[1] === 'z') {
    if (typeof DecompressionStream !== 'function') throw new Error('This browser is too old to open the link. Please update it.');
    try { bytes = await through(bytes, new DecompressionStream('deflate-raw'), 2e6); } catch (e) { throw e.message.startsWith('This link') ? e : new Error('Part of this link is missing. Ask for it again, and copy all of it.'); }
  }
  let data;
  try { data = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new Error('This link is damaged. Ask for it again.'); }
  return unpack(data);
}

// ---------- what goes in, and what changed ----------
// Everything still ahead, plus anything cancelled or moved that a classmate may still be planning for.
export const forSharing = (items, now) => items.filter((it) => !it.vague && (it.noDate ? now - it.at < 21 * DAY : (it.end || it.due) >= at0(now))).sort((a, b) => (a.noDate ? 1 : 0) - (b.noDate ? 1 : 0) || a.due - b.due);

const sameMoment = (a, b) => (a && b ? a.getTime() === b.getTime() : !a && !b);
export function whatChanged(before, after) {
  const out = [];
  const left = new Map(before.items.map((it) => [it.key, it]));
  const label = (it) => `${it.title.toLowerCase()}|${packAudience(it.audience)}`;
  for (const it of after.items) {
    let old = left.get(it.key);
    if (!old) { // someone else's phone may have made this board: fall back to the title
      const same = [...left.values()].filter((x) => label(x) === label(it));
      if (same.length === 1) [old] = same;
    }
    if (!old) { out.push({ kind: it.status === 'cancelled' ? 'cancelled' : 'new', item: it }); continue; }
    left.delete(old.key);
    if (it.status === 'cancelled' && old.status !== 'cancelled') out.push({ kind: 'cancelled', item: it, from: old.due });
    else if (it.status === 'moved' && old.status !== 'moved') out.push({ kind: 'waiting', item: it, from: old.due });
    else if (it.status === 'open' && (old.status !== 'open' || !sameMoment(old.due, it.due) || old.hasTime !== it.hasTime)) out.push({ kind: old.status === 'open' && sameDay(old.due, it.due) ? 'time' : 'moved', item: it, from: old.due, fromTime: old.hasTime });
    else if ((it.place || '') !== (old.place || '') && it.place) out.push({ kind: 'place', item: it, from: old.place });
  }
  // Something still ahead that is no longer on the list
  for (const old of left.values()) if (old.due && old.due >= at0(after.made) && old.status === 'open') out.push({ kind: 'gone', item: old });
  return out;
}

export function newId() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(7)), (b) => abc[b % abc.length]).join('');
}
