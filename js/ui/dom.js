export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;

// Small things kept in this browser only. Private windows may refuse, and the page still works.
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(`noticed:${k}`)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`noticed:${k}`, JSON.stringify(v)); } catch { /* not kept */ } },
};

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* older browsers and blocked clipboards */ }
  const box = Object.assign(document.createElement('textarea'), { value: text, className: 'offscreen' });
  (document.querySelector('dialog[open]') || document.body).append(box);
  box.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* shown to the person instead */ }
  box.remove();
  return ok;
}

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
