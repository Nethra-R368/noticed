// A small file server for the browser test: serves this folder on a free port.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', txt: 'text/plain; charset=utf-8', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };

export function serve(port = 0) {
  let down = false;
  const server = http.createServer(async (req, res) => {
    if (down) { req.socket.destroy(); return; } // as if there were no internet
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    try {
      if (!file.startsWith(ROOT)) throw new Error('outside');
      const body = await fs.readFile(file);
      res.writeHead(200, { 'content-type': TYPE[file.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end('Not found'); }
  });
  return new Promise((ok) => { server.listen(port, '127.0.0.1', () => ok({ url: `http://localhost:${server.address().port}/`, cut: (yes) => { down = yes; }, close: () => { server.close(); server.closeAllConnections(); } })); });
}
