// False alarms: how many ordinary text messages does Noticed wrongly list as something to do?
// Run: node eval/sms.mjs            (downloads the UCI SMS Spam Collection the first time)
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';
import { extract } from '../js/core/extract.js';

const FILE = fileURLToPath(new URL('.cache/sms.zip', import.meta.url));
if (!fs.existsSync(FILE)) {
  const r = await fetch('https://archive.ics.uci.edu/static/public/228/sms+spam+collection.zip');
  if (!r.ok) throw new Error(`The download failed: ${r.status}`);
  fs.mkdirSync(fileURLToPath(new URL('.cache/', import.meta.url)), { recursive: true });
  fs.writeFileSync(FILE, Buffer.from(await r.arrayBuffer()));
}
// The list at the end of a zip says where each file is and how long it is
function unzip(zip, name) {
  for (let p = zip.readUInt32LE(zip.lastIndexOf('PK\x05\x06', undefined, 'latin1') + 16); zip.readUInt32LE(p) === 0x02014b50;) {
    const [n, x, c] = [28, 30, 32].map((k) => zip.readUInt16LE(p + k));
    if (zip.toString('utf8', p + 46, p + 46 + n) === name) {
      const at = zip.readUInt32LE(p + 42), from = at + 30 + zip.readUInt16LE(at + 26) + zip.readUInt16LE(at + 28), data = zip.subarray(from, from + zip.readUInt32LE(p + 20));
      return (zip.readUInt16LE(p + 10) ? inflateRawSync(data) : data).toString('utf8');
    }
    p += 46 + n + x + c;
  }
  throw new Error(`${name} is not in the zip`);
}
// "ham" marks a personal message, "spam" an advert
const texts = unzip(fs.readFileSync(FILE), 'SMSSpamCollection').split('\n').filter((l) => l.startsWith('ham\t')).map((l) => l.slice(4).trim());
const at = new Date(2026, 11, 9, 10);
const listed = texts.map((text, i) => [text, extract([{ at, sender: `Person ${i}`, text }]).items]).filter(([, items]) => items.length);
console.log(`${texts.length} personal messages, ${listed.length} put on the list:`);
for (const [text, items] of listed) console.log(`  "${items[0].title}" from: ${text.slice(0, 160)}`);
