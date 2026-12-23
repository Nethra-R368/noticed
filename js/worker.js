// Reads chats away from the page, so scrolling stays smooth while a year of messages is read.
import { parseChat, readZipText } from './core/parse.js';
import { extract } from './core/extract.js';

export async function readChats({ files = [], text = '', messages = null, official = [] }) {
  let all = messages;
  if (!all) {
    const lists = await Promise.all(files.map(async (f) => parseChat(/\.zip$/i.test(f.name) || f.type.includes('zip') ? await readZipText(await f.arrayBuffer()) : await f.text())));
    if (text) lists.push(parseChat(text));
    // Several groups are read as one, in the order things were said. The same export twice counts once.
    const seen = new Set();
    all = lists.flat().filter((m) => { const k = `${+m.at}|${m.sender}|${m.text}`; if (lists.length > 1 && seen.has(k)) return false; seen.add(k); return true; });
    if (lists.length > 1) all.sort((a, b) => a.at - b.at);
  }
  return { messages: all, ...extract(all, { official }) };
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({ data }) => {
    try { self.postMessage({ id: data.id, result: await readChats(data.job) }); } catch (e) { self.postMessage({ id: data.id, error: e.message || 'This file could not be read.' }); }
  };
}
