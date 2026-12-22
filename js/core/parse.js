// Reads a WhatsApp "Export chat" text file (Android or iPhone) into messages.
// Android: 22/12/26, 9:14 pm - Priya: text
// iPhone:  [22/12/26, 9:14:05 PM] Priya: text

const ANDROID = /^(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([ap]\.?\s?m\.?)?\s+-\s+([\s\S]*)$/i;
const IPHONE = /^\[(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4}),?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([ap]\.?\s?m\.?)?\]\s+([\s\S]*)$/i;
const SKIP = /^(<media omitted>|this message was deleted|you deleted this message|null|<attached: .*>|image omitted|video omitted|sticker omitted|document omitted|audio omitted|gif omitted)$/i;

function clean(text) {
  return text.replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/[\u202f\u00a0]/g, ' ').replace(/\r\n?/g, '\n');
}

export function parseChat(raw, { order } = {}) {
  const lines = clean(raw).split('\n');
  const rows = [];
  for (const line of lines) {
    const m = ANDROID.exec(line) || IPHONE.exec(line);
    if (m) rows.push({ m, extra: [] });
    else if (rows.length) rows[rows.length - 1].extra.push(line);
  }
  if (!rows.length) {
    const text = clean(raw).trim();
    return text ? [{ at: new Date(), sender: 'Pasted text', text, pasted: true }] : [];
  }
  // Day first unless the file proves otherwise (a second number above 12).
  const dayFirst = order ? order === 'dmy' : !rows.some(({ m }) => +m[2] > 12) || rows.some(({ m }) => +m[1] > 12);
  const out = [];
  for (const { m, extra } of rows) {
    const [a, b, y] = [+m[1], +m[2], +m[3]];
    const [d, mo] = dayFirst ? [a, b] : [b, a];
    let h = +m[4];
    if (m[7]) h = (h % 12) + (/^p/i.test(m[7]) ? 12 : 0);
    const at = new Date(y < 100 ? 2000 + y : y, mo - 1, d, h, +m[5]);
    const rest = [m[8], ...extra].join('\n');
    const i = rest.indexOf(': ');
    if (i < 1 || i > 60) continue; // system line such as "Priya added Arjun"
    const sender = rest.slice(0, i).replace(/^~\s*/, '').trim();
    const text = rest.slice(i + 2).trim();
    if (!text || SKIP.test(text)) continue;
    out.push({ at, sender, text });
  }
  return out;
}

// iPhone exports are .zip files holding _chat.txt. Reads it with the browser's own inflater.
export async function readZipText(buffer) {
  const v = new DataView(buffer);
  let e = -1;
  for (let i = buffer.byteLength - 22; i >= Math.max(0, buffer.byteLength - 66000); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  }
  if (e < 0) throw new Error('This is not a zip file.');
  const count = v.getUint16(e + 10, true);
  let p = v.getUint32(e + 16, true);
  const entries = [];
  for (let k = 0; k < count; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buffer, p + 46, nameLen));
    entries.push({ name, method, size, local });
    p += 46 + nameLen + extraLen + commentLen;
  }
  const entry = entries.find((x) => /_chat\.txt$/i.test(x.name)) || entries.find((x) => /\.txt$/i.test(x.name));
  if (!entry) throw new Error('No chat text file inside this zip.');
  const start = entry.local + 30 + v.getUint16(entry.local + 26, true) + v.getUint16(entry.local + 28, true);
  const data = new Uint8Array(buffer, start, entry.size);
  if (entry.method === 0) return new TextDecoder().decode(data);
  if (entry.method !== 8) throw new Error('This zip uses a compression this page cannot read.');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new TextDecoder().decode(await new Response(stream).arrayBuffer());
}
