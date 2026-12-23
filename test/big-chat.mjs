// Makes a large class chat with known answers: chatter, notices, changes, repeats and questions.
// Used to check speed, and that nothing planted is lost among tens of thousands of messages.
const SUBJECTS = ['DBMS', 'OS', 'CN', 'DAA', 'TOC', 'DSP', 'VLSI', 'EVS'];
const CHATTER = ['ok', 'okk', 'thanks', '👍', '😂😂', 'bro where are you', 'canteen?', 'lol same', 'anyone in the library', 'good morning', 'who has the charger', 'sir is coming', 'nice', 'happy birthday da 🎉', 'match was too good yesterday',
  'can someone send notes', 'free now?', 'bus is late again', 'did you eat', 'haha no way', 'see you at 5', 'my phone died', 'which bench', 'enna panra', 'kya scene hai', 'send the ppt pls', 'link not working', 'it is raining heavily', 'I will come late', '<Media omitted>'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// A small repeatable random number maker, so the same chat is made every time.
function random(seed) {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function bigChat(size, seed = 7) {
  const rnd = random(seed);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const messages = [], truth = [], later = [];
  const count = {};
  let at = new Date(2026, 5, 1, 8, 0);
  const say = (sender, text) => messages.push({ at: new Date(at), sender, text });
  const day = (d) => `${d.getDate()} ${MON[d.getMonth()]}`;
  const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  while (messages.length < size) {
    at = new Date(at.getTime() + (1 + rnd() * 9) * 60000);
    if (later.length && later[0].when <= at) {
      const { item, days } = later.shift();
      item.due = plus(item.due, days); item.changed = true;
      say('Priya (CR)', pick([`${item.name} is extended to ${day(item.due)}`, `${item.name} postponed to ${day(item.due)}`]));
      continue;
    }
    const r = rnd();
    if (r < 0.004) {
      const s = pick(SUBJECTS), n = (count[s] = (count[s] || 0) + 1);
      const item = { name: `${s} assignment ${n}`, due: plus(at, 4 + Math.floor(rnd() * 12)), changed: false };
      truth.push(item);
      say('Priya (CR)', pick([`${item.name} must be submitted by ${day(item.due)}`, `${item.name} last date is ${day(item.due)}`, `Submit ${item.name} on or before ${day(item.due)}`]));
      if (rnd() < 0.4) { later.push({ when: plus(at, 2), item, days: 1 + Math.floor(rnd() * 6) }); later.sort((x, y) => x.when - y.when); }
    } else if (r < 0.012 && truth.length) say(`Student ${Math.floor(rnd() * 60)}`, `when is ${pick(truth).name.toLowerCase()} due?`);
    else say(`Student ${Math.floor(rnd() * 60)}`, pick(CHATTER));
  }
  return { messages, truth };
}
