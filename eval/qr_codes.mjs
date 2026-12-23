// Draws the QR code of the sample class twice, once from the short link and once from the same link written as digits.
// Then `python eval/qr_photos.py` tests which one a camera can read.
import fs from 'node:fs';
import { parseChat } from '../js/core/parse.js';
import { extract } from '../js/core/extract.js';
import { toLink, qrLink, forSharing } from '../js/core/board.js';
import { qr } from '../js/core/qr.js';

const messages = parseChat(fs.readFileSync(new URL('../sample/cse-b.txt', import.meta.url), 'utf8')), now = new Date(2026, 11, 17, 9);
const link = await toLink({ id: 'abc1234', name: 'CSE B, 3rd year', made: now, messages: messages.length, items: forSharing(extract(messages).items, now) }, 'https://nethra-r368.github.io/noticed/');
const codes = Object.fromEntries(Object.entries({ letters: link, digits: qrLink(link) }).map(([name, text]) => [name, { text, rows: qr(text).map((r) => [...r].join('')) }]));
for (const [name, c] of Object.entries(codes)) console.log(`${name.padEnd(8)} ${c.text.length} characters, ${c.rows.length} squares across`);
fs.mkdirSync(new URL('.cache/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('.cache/codes.json', import.meta.url), JSON.stringify(codes));
