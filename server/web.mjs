// Server web lokal: file statis di web/ + POST /rpc. Hanya 127.0.0.1.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

export function startWeb(port, rpc) {
  const server = createServer(async (req, res) => {
    const send = (code, body, type = 'application/json') => {
      res.writeHead(code, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    // tolak Host asing (DNS rebinding) dan POST lintas situs (header khusus memaksa preflight)
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) return send(403, { error: 'host ditolak' });
    try {
      if (req.method === 'POST' && req.url === '/rpc') {
        if (req.headers['x-voltcraft'] !== '1') return send(403, { error: 'ditolak' });
        let raw = '';
        for await (const chunk of req) { raw += chunk; if (raw.length > 5e6) return send(413, { error: 'terlalu besar' }); }
        const { action, p } = JSON.parse(raw);
        return send(200, { data: await rpc(action, p) });
      }
      const url = req.url.split('?')[0];
      if (url === '/config.js') return send(200, 'window.VOLTCRAFT = { mode: "local" };', 'text/javascript');
      const file = path.join(WEB, url === '/' ? 'index.html' : path.basename(url));
      return send(200, await readFile(file), TYPES[path.extname(file)] || 'application/octet-stream');
    } catch (e) {
      send(e.code === 'ENOENT' ? 404 : 400, { error: e.message });
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', e => (e.code === 'EADDRINUSE' ? resolve(null) : reject(e)));
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}
