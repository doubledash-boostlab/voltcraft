// Server web lokal: file statis di web/ + POST /rpc. Hanya 127.0.0.1.
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
// hanya skrip dari server ini yang boleh jalan, dan halaman tidak boleh dibingkai situs lain
const SECURITY = {
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
};
// Alamat → file di dalam web/. Ditolak: keluar folder, segmen tersembunyi, dan jenis file di luar daftar.
function staticFile(pathname) {
  const rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).slice(1);
  const file = path.resolve(WEB, rel);
  if (!file.startsWith(WEB + path.sep) || rel.split(/[\\/]/).some(s => s.startsWith('.')) || !TYPES[path.extname(file)]) return null;
  return file;
}

// purpose memisahkan tanda tangan: jawaban /who tidak bisa dipakai untuk memanggil /rpc
export const sign = (token, purpose, data) => createHmac('sha256', token).update(purpose + ':' + data).digest('hex');

// token: hanya yang bisa membaca file di HOME (pemilik komputer) boleh memanggil /rpc
export function startWeb(port, rpc, token) {
  const server = createServer(async (req, res) => {
    const send = (code, body, type = 'application/json') => {
      res.writeHead(code, { 'content-type': type + '; charset=utf-8', 'cache-control': 'no-store', ...SECURITY });
      res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
    };
    // tolak Host asing (DNS rebinding) dan POST lintas situs (header khusus memaksa preflight)
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host)) return send(403, { error: 'host ditolak' });
    try {
      const { pathname, searchParams } = new URL(req.url, 'http://x');
      if (pathname === '/who') return send(200, { proof: sign(token, 'who', searchParams.get('n') || '') });
      if (req.method === 'POST' && req.url === '/rpc') {
        const denied = { error: 'Ditolak. Buka web lewat link dari perintah "buka web wirely".' };
        if (req.headers['x-wirely'] !== '1') return send(403, denied);
        let raw = '';
        for await (const chunk of req) { raw += chunk; if (raw.length > 5e6) return send(413, { error: 'terlalu besar' }); }
        // browser mengirim token; proses lain mengirim tanda tangan isi permintaan (token tidak ikut)
        const ts = req.headers['x-wirely-time'];
        const ok = req.headers['x-wirely-token'] === token
          || (Math.abs(Date.now() - ts) < 30000 && req.headers['x-wirely-sign'] === sign(token, 'rpc', ts + raw));
        if (!ok) return send(403, denied);
        const { action, p } = JSON.parse(raw);
        return send(200, { data: await rpc(action, p) });
      }
      const url = pathname;
      if (url === '/config.js') return send(200, 'window.WIRELY = { mode: "local" };', 'text/javascript');
      const file = staticFile(url);
      if (!file) return send(404, { error: 'tidak ada' });
      return send(200, await readFile(file), TYPES[path.extname(file)]);
    } catch (e) {
      send(['ENOENT', 'EISDIR'].includes(e.code) ? 404 : 400, { error: e.message });
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', e => (e.code === 'EADDRINUSE' ? resolve(null) : reject(e)));
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}
