// The chat map: every message is one small line, like a page of text seen from far away.
// Messages that hold a date are highlighted, and a curve joins an announcement to its change.
import { day, clock } from '../core/say.js';

const LABEL = 20; // room for the dates above the columns
const COLOUR = { task: '--todo', repeat: '--todo', answer: '--todo', change: '--change', question: '--ask' };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) ** 3);

export function chatMap(canvas, tip, { onPick, say }) {
  const ctx = canvas.getContext('2d');
  let data = null, place = null, picked = -1, frame = 0, colours = {}, progress = 1;

  // Chooses how small the lines must be for the whole chat to fit, then puts every message in a column.
  function layout() {
    const width = canvas.clientWidth, n = data.messages.length;
    if (!width || !n) return null;
    const tall = width < 600 ? 250 : 312;
    const days = [];
    data.messages.forEach((m, i) => { if (!i || m.at.toDateString() !== data.messages[i - 1].at.toDateString()) days.push(i); });
    let best = null;
    for (const step of [9, 8, 7, 6, 5, 4, 3.5, 3, 2.5, 2, 1.5, 1]) {
      const gaps = step >= 4;
      const rows = Math.floor(tall / step);
      const cols = Math.ceil((n + (gaps ? days.length : 0)) / rows);
      best = { step, rows, cols, gaps };
      if (width / cols >= step * (step >= 4 ? 13 : 7)) break;
    }
    const { step, rows, cols, gaps } = best;
    const colW = Math.min(width / cols, 230), pad = Math.min(16, colW * 0.16);
    const x = new Float32Array(n), y = new Float32Array(n), len = new Float32Array(n), grid = new Int32Array(rows * cols * 2).fill(-1), heads = [];
    const starts = new Set(days);
    let slot = 0;
    for (let i = 0; i < n; i++) {
      if (gaps && starts.has(i) && slot % rows) slot++;
      const col = Math.floor(slot / rows), row = slot % rows;
      if (!heads[col]) heads[col] = { x: col * colW, at: data.messages[i].at };
      grid[slot] = i;
      x[i] = col * colW; y[i] = LABEL + row * step + step / 2;
      len[i] = Math.max(0.13, Math.min(1, data.messages[i].text.length / 74)) * (colW - pad);
      slot++;
    }
    const used = slot > rows ? rows : slot;
    return { width, height: LABEL + Math.ceil(used * step) + 6, step, rows, colW, pad, x, y, len, grid, heads };
  }

  function paint(p) {
    const { width, height, step, x, y, len, colW, pad, heads } = place;
    const n = data.messages.length, ratio = Math.min(3, window.devicePixelRatio || 1);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const thick = Math.max(1, Math.min(2.4, step * 0.4));
    const shown = Math.ceil(n * ease(p / 0.5));
    ctx.font = "13px 'Atkinson Hyperlegible Next', system-ui, sans-serif";
    ctx.textBaseline = 'top';
    ctx.fillStyle = colours.soft;
    const every = Math.ceil(58 / colW);
    heads.forEach((h, c) => { if (c % every === 0 && h.x < width * ease(p / 0.5) + 1) ctx.fillText(day(h.at).replace(/^\w+ /, ''), h.x, 0); });

    ctx.fillStyle = colours.chat;
    for (let i = 0; i < shown; i++) if (!COLOUR[data.marks[i].role]) ctx.fillRect(x[i], y[i] - thick / 2, len[i], thick);
    const band = Math.max(3, Math.min(step + 2.5, 11));
    data.marks.forEach((m, i) => {
      const c = COLOUR[m.role];
      if (!c || i >= shown) return;
      const grow = ease((p - 0.32 - 0.25 * (i / n)) / 0.22);
      const w = Math.max(len[i], (colW - pad) * 0.4);
      if (grow > 0) {
        ctx.globalAlpha = m.role === 'repeat' || m.role === 'answer' ? 0.55 : 1;
        ctx.fillStyle = colours[c];
        ctx.beginPath();
        ctx.moveTo(x[i] - 1, y[i] - band / 2 + 0.6); ctx.lineTo(x[i] - 1 + (w + 4) * grow, y[i] - band / 2 - 0.4);
        ctx.lineTo(x[i] - 1.5 + (w + 3) * grow, y[i] + band / 2 - 0.4); ctx.lineTo(x[i] - 2, y[i] + band / 2 + 0.6);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = grow > 0 ? colours.on : colours.chat;
      ctx.fillRect(x[i] + 1, y[i] - thick / 2, len[i] - 1, thick);
    });

    // Curves from an announcement to each change of it
    const draw = ease((p - 0.66) / 0.34);
    if (draw > 0) for (const [a, b] of data.arcs) {
      const x1 = x[a] + Math.max(len[a], (colW - pad) * 0.4) + 3, y1 = y[a], x2 = x[b] - 3, y2 = y[b];
      const back = x2 < x1 + 14; // the change sits in the same column: go out and come back
      const bx = back ? x[b] + Math.max(len[b], (colW - pad) * 0.4) + 4 : x2;
      const room = (width - Math.max(x1, bx) - 3) / 0.75; // the widest curve that still fits beside the last column
      const reach = back ? Math.max(6, Math.min(46, 14 + Math.abs(y2 - y1) * 0.35, room)) : Math.max(22, (x2 - x1) * 0.5);
      const c = [x1, y1, x1 + reach, y1, back ? bx + reach : x2 - reach, y2, bx, y2];
      const size = Math.hypot(x2 - x1, y2 - y1) * 1.6 + 60;
      ctx.lineWidth = step < 3 ? 1.2 : 1.8; ctx.strokeStyle = colours.pinkline; ctx.setLineDash([size * draw, size]);
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]); ctx.stroke(); ctx.setLineDash([]);
      if (draw > 0.9) { const s = step < 3 ? 3 : 4.4, d = back ? -1 : 1; ctx.fillStyle = colours.pinkline; ctx.beginPath(); ctx.moveTo(bx + d * 2, y2); ctx.lineTo(bx - d * s, y2 - s); ctx.lineTo(bx - d * s, y2 + s); ctx.fill(); }
    }
    if (picked >= 0) {
      ctx.strokeStyle = colours.ink; ctx.lineWidth = 2;
      ctx.strokeRect(x[picked] - 3, y[picked] - band / 2 - 2.5, Math.max(len[picked], COLOUR[data.marks[picked].role] ? (colW - pad) * 0.4 : 0) + 8, band + 5);
    }
  }

  function refresh() {
    if (!data) return;
    const css = getComputedStyle(document.documentElement);
    colours = { ink: css.getPropertyValue('--ink').trim(), soft: css.getPropertyValue('--soft').trim(), chat: css.getPropertyValue('--chat').trim(), on: css.getPropertyValue('--on').trim(), pinkline: css.getPropertyValue('--pinkline').trim() };
    for (const c of ['--todo', '--change', '--ask']) colours[c] = css.getPropertyValue(c).trim();
    place = layout();
    if (!place) return;
    const ratio = Math.min(3, window.devicePixelRatio || 1);
    canvas.style.height = `${place.height}px`;
    canvas.width = Math.round(place.width * ratio); canvas.height = Math.round(place.height * ratio);
    paint(progress);
  }

  function play() {
    cancelAnimationFrame(frame);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) { progress = 1; refresh(); return; }
    const begin = performance.now();
    progress = 0;
    const tick = (t) => {
      progress = Math.min(1, Math.max(0, (t - begin) / 2100));
      if (place) paint(progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    setTimeout(() => { if (progress < 1 && document.hidden) { cancelAnimationFrame(frame); progress = 1; if (place) paint(1); } }, 2600);
  }

  // The message under the finger or mouse. A coloured line nearby wins, because lines are tiny.
  function under(e, reach) {
    if (!place) return -1;
    const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    let best = -1, close = reach;
    data.marked.forEach((i) => {
      const w = Math.max(place.len[i], (place.colW - place.pad) * 0.4);
      const d = Math.hypot(Math.max(0, place.x[i] - px, px - place.x[i] - w), place.y[i] - py);
      if (d < close) { close = d; best = i; }
    });
    if (best >= 0) return best;
    const col = Math.floor(px / place.colW), row = Math.floor((py - LABEL) / place.step);
    return row < 0 || row >= place.rows || col < 0 ? -1 : place.grid[col * place.rows + row] ?? -1;
  }

  function show(i) {
    if (i === picked) return;
    picked = i;
    if (place && progress === 1) paint(1);
    tip.hidden = i < 0;
    if (i < 0) return;
    tip.replaceChildren(...say(data.messages[i], data.marks[i]));
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const left = Math.max(0, Math.min(place.x[i], place.width - w));
    const below = place.y[i] + 14;
    tip.style.transform = `translate(${left}px, ${below + h > place.height + 90 ? place.y[i] - h - 12 : below}px)`;
    const at = data.marked.indexOf(i);
    if (at >= 0) { canvas.setAttribute('aria-valuenow', at + 1); canvas.setAttribute('aria-valuetext', tip.innerText.replace(/\s+/g, ' ')); }
  }

  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') show(under(e, 7)); });
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(-1); });
  canvas.addEventListener('click', (e) => {
    const i = under(e, 16), touch = picked !== i;
    show(i);
    // On a phone the first tap shows the message, the second opens the item
    if (i >= 0 && data.marks[i].item && !(touch && matchMedia('(hover: none)').matches)) onPick(data.marks[i].item, i);
  });
  canvas.addEventListener('keydown', (e) => {
    const at = data ? data.marked.indexOf(picked) : -1, n = data?.marked.length || 0;
    const go = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: n - 1 }[e.key];
    if (go !== undefined && n) { e.preventDefault(); show(data.marked[Math.max(0, Math.min(n - 1, go))]); }
    if ((e.key === 'Enter' || e.key === ' ') && picked >= 0 && data.marks[picked].item) { e.preventDefault(); onPick(data.marks[picked].item, picked); }
    if (e.key === 'Escape') show(-1);
  });
  canvas.addEventListener('blur', () => show(-1));

  let width = 0;
  new ResizeObserver(() => { if (canvas.clientWidth !== width) { width = canvas.clientWidth; tip.hidden = true; picked = -1; refresh(); } }).observe(canvas);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', refresh);
  document.fonts?.ready.then(refresh);

  return {
    set({ messages, marks }) {
      const last = new Map(), arcs = [];
      marks.forEach((m, i) => {
        if (!m.item) return;
        if (m.role === 'change' && last.has(m.item.key)) arcs.push([last.get(m.item.key), i]);
        if (m.role === 'task' || m.role === 'change') last.set(m.item.key, i);
      });
      data = { messages, marks, arcs, marked: marks.map((m, i) => (COLOUR[m.role] ? i : -1)).filter((i) => i >= 0) };
      picked = -1; tip.hidden = true;
      for (const [k, v] of Object.entries({ role: 'slider', 'aria-valuemin': 1, 'aria-valuemax': data.marked.length || 1, 'aria-valuenow': 1, 'aria-valuetext': 'Use the arrow keys to read the marked messages', 'aria-label': `Map of ${messages.length} messages, ${data.marked.length} of them about dates` })) canvas.setAttribute(k, v);
      refresh(); play();
    },
    replay: play,
  };
}

export const stamp = (d) => `${day(d)}, ${clock(d)}`;
