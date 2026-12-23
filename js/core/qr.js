// Draws QR codes, so a class board can be scanned from a projector or a printed notice.
// Text takes 8 bits a letter. A long run of digits at the end is packed three to 10 bits.
// Versions 1 to 40, following the QR standard (ISO/IEC 18004). The two tables and the
// order of steps follow Project Nayuki's reference explanation (MIT licence).
const PER_BLOCK = {
  L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
};
const BLOCKS = {
  L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
};
const LEVEL = { L: 1, M: 0 };

// Bits left for data and error correction once the fixed patterns are drawn
function room(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
const dataBytes = (v, l) => Math.floor(room(v) / 8) - PER_BLOCK[l][v] * BLOCKS[l][v];
export const capacity = (l = 'L') => dataBytes(40, l) - 3;

// ---------- error correction (Reed-Solomon) ----------
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function generator(n) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const next = new Array(g.length + 1).fill(0);
    g.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]); });
    g = next;
  }
  return g.slice(1);
}
function remainder(data, gen) {
  const r = new Array(gen.length).fill(0);
  for (const b of data) {
    const f = b ^ r.shift();
    r.push(0);
    if (f) gen.forEach((c, i) => { r[i] ^= mul(c, f); });
  }
  return r;
}

// The text as one or two pieces: letters, then digits
function pieces(text) {
  const [, front, digits] = /^([\s\S]*?)(\d{24,})?$/.exec(text);
  return { bytes: new TextEncoder().encode(front), digits: digits || '' };
}
const countBits = (v) => (v < 10 ? [8, 10] : v < 27 ? [16, 12] : [16, 14]);
const bitsFor = ({ bytes, digits }, v) => (bytes.length || !digits ? 4 + countBits(v)[0] + bytes.length * 8 : 0) + (digits ? 4 + countBits(v)[1] + Math.ceil((digits.length * 10) / 3) : 0);

function codewords({ bytes, digits }, v, l) {
  const bits = [];
  const put = (value, n) => { for (let i = n - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
  if (bytes.length || !digits) { put(4, 4); put(bytes.length, countBits(v)[0]); for (const b of bytes) put(b, 8); }
  if (digits) { put(1, 4); put(digits.length, countBits(v)[1]); for (let i = 0; i < digits.length; i += 3) { const d = digits.slice(i, i + 3); put(+d, [0, 4, 7, 10][d.length]); } }
  const max = dataBytes(v, l) * 8;
  put(0, Math.min(4, max - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < max; pad ^= 0xfd) put(pad, 8); // 0xEC and 0x11 in turn
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));

  const count = BLOCKS[l][v], ecc = PER_BLOCK[l][v], all = Math.floor(room(v) / 8);
  const short = Math.floor(all / count) - ecc, shortCount = count - (all % count);
  const gen = generator(ecc);
  const blocks = [];
  for (let i = 0, k = 0; i < count; i++) {
    const part = data.slice(k, k += short + (i < shortCount ? 0 : 1));
    blocks.push({ part, check: remainder(part, gen) });
  }
  const out = [];
  for (let i = 0; i <= short; i++) for (const b of blocks) if (i < b.part.length) out.push(b.part[i]);
  for (let i = 0; i < ecc; i++) for (const b of blocks) out.push(b.check[i]);
  return out;
}

// ---------- drawing ----------
const MASKS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function blank(v) {
  const size = 17 + 4 * v;
  const dark = Array.from({ length: size }, () => new Uint8Array(size));
  const fixed = Array.from({ length: size }, () => new Uint8Array(size));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < size && y < size) { dark[y][x] = on ? 1 : 0; fixed[y][x] = 1; } };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  }
  if (v > 1) {
    const n = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
    const at = [6];
    for (let p = size - 7; at.length < n; p -= step) at.splice(1, 0, p);
    at.forEach((x, i) => at.forEach((y, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
  }
  if (v >= 7) {
    let rem = v;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const bits = (v << 12) | rem;
    for (let i = 0; i < 18; i++) { const on = (bits >>> i) & 1, a = size - 11 + (i % 3), b = Math.floor(i / 3); set(a, b, on); set(b, a, on); }
  }
  return { size, dark, fixed, set };
}

function format(g, l, mask) {
  const data = (LEVEL[l] << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412;
  const bit = (i) => (bits >>> i) & 1;
  for (let i = 0; i <= 5; i++) g.set(8, i, bit(i));
  g.set(8, 7, bit(6)); g.set(8, 8, bit(7)); g.set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) g.set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) g.set(g.size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) g.set(8, g.size - 15 + i, bit(i));
  g.set(8, g.size - 8, true);
}

// Lower is easier to scan: no long runs, no blocks, no false corners, about half dark.
function untidiness(m) {
  const n = m.length;
  let score = 0, dark = 0;
  const line = (at) => {
    let run = 0, colour = -1, past = 0; // past: the last 11 modules as bits
    for (let i = 0; i < n; i++) {
      const c = at(i);
      if (c === colour) { run++; if (run === 5) score += 3; else if (run > 5) score++; } else { colour = c; run = 1; }
      past = ((past << 1) | c) & 0x7ff;
      if (i >= 10 && (past === 0x5d0 || past === 0x05d)) score += 40;
    }
  };
  for (let k = 0; k < n; k++) { line((i) => m[k][i]); line((i) => m[i][k]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    dark += m[y][x];
    if (x && y && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x] && m[y][x] === m[y - 1][x - 1]) score += 3;
  }
  return score + Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10;
}

// Returns rows of 0 and 1, or null when the text is too long for any QR code.
export function qr(text) {
  const parts = pieces(text);
  const fits = (v, l) => bitsFor(parts, v) <= dataBytes(v, l) * 8;
  let v = 1;
  while (v <= 40 && !fits(v, 'L')) v++;
  if (v > 40) return null;
  const l = fits(v, 'M') ? 'M' : 'L'; // stronger error correction when it costs nothing
  const words = codewords(parts, v, l);
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const g = blank(v);
    format(g, l, mask);
    let i = 0;
    for (let right = g.size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let k = 0; k < g.size; k++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = ((right + 1) & 2) === 0 ? g.size - 1 - k : k;
        if (g.fixed[y][x]) continue;
        const on = i < words.length * 8 ? (words[i >>> 3] >>> (7 - (i & 7))) & 1 : 0;
        i++;
        g.dark[y][x] = MASKS[mask](x, y) ? on ^ 1 : on;
      }
    }
    const score = untidiness(g.dark);
    if (!best || score < best.score) best = { score, rows: g.dark, version: v };
  }
  return best.rows;
}

export function qrSVG(text, { label = 'QR code' } = {}) {
  const rows = qr(text);
  if (!rows) return null;
  const n = rows.length + 8;
  let d = '';
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x]) { let w = 1; while (row[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="${label}"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`;
}
