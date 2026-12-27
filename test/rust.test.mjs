// Program Rust sungguhan lawan Supabase tiruan yang database-nya migrasi asli. Bangun dulu: npm run build
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { createServer, request } from 'node:http';
import { createHmac } from 'node:crypto';
import { mkdtemp, rm, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { localDb } from './localdb.mjs';

const BIN = process.env.WIRELY_BIN || fileURLToPath(new URL(`../rust/target/release/wirely${process.platform === 'win32' ? '.exe' : ''}`, import.meta.url));

async function fakeSupabase(port, rpc) {
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', c => raw += c).on('end', async () => {
      const send = (code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
      const body = JSON.parse(raw || '{}');
      if (req.url.startsWith('/auth')) return body.password === 'benar' ? send(200, { access_token: 't' }) : send(400, { msg: 'Invalid login' });
      try { send(200, await rpc(body.action, body.p)); } catch (e) { send(400, { message: e.message }); }
    });
  });
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  return server;
}

function program(args, home, port) {
  return spawn(BIN, args, { env: { ...process.env, WIRELY_HOME: home, WIRELY_PORT: String(port), WIRELY_VAULT: 'off' } });
}

const connect = (home, supabase, password) => new Promise(done => {
  const proc = program(['connect'], home, 4394);
  proc.stdin.end(`http://127.0.0.1:${supabase}\nanon\na@b.co\n${password}\n`);
  proc.on('exit', done);
});

function mcp(home, port) {
  const proc = program(['mcp'], home, port);
  const waiting = new Map();
  createInterface({ input: proc.stdout }).on('line', l => { const m = JSON.parse(l); waiting.get(m.id)?.(m.result); });
  let id = 0;
  const send = (method, params) => new Promise(r => { waiting.set(++id, r); proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const tool = async (name, args = {}) => {
    const r = await send('tools/call', { name, arguments: args });
    return r.isError ? Promise.reject(new Error(r.content[0].text)) : JSON.parse(r.content[0].text);
  };
  return { proc, send, tool };
}

// http.request, bukan fetch: tes butuh memalsukan Host dan mengirim alamat apa adanya (../)
const get = (port, target, headers = {}) => new Promise((resolve, reject) => request({ host: '127.0.0.1', port, path: target, headers }, res => { res.resume(); resolve(res); }).on('error', reject).end());

test('sambung satu langkah: config tersimpan hanya kalau login berhasil', async () => {
  const fake = await fakeSupabase(4393, async () => ({}));
  const home = await mkdtemp(path.join(tmpdir(), 'wirely-'));
  try {
    assert.equal(await connect(home, 4393, 'salah'), 1);
    await assert.rejects(stat(path.join(home, 'config.json')));
    assert.equal(await connect(home, 4393, 'benar'), 0);
    assert.deepEqual(JSON.parse(await readFile(path.join(home, 'config.json'), 'utf8')), { url: 'http://127.0.0.1:4393', anon_key: 'anon', email: 'a@b.co', password: 'benar' });
    if (process.platform !== 'win32') assert.equal((await stat(path.join(home, 'config.json'))).mode & 0o777, 0o600);
  } finally {
    fake.close();
    await rm(home, { recursive: true, force: true });
  }
});

test('MCP, web, dan chat dari program Rust', async () => {
  const { rpc } = await localDb();
  const fake = await fakeSupabase(4395, rpc);
  const home = await mkdtemp(path.join(tmpdir(), 'wirely-'));
  assert.equal(await connect(home, 4395, 'benar'), 0);
  const a = mcp(home, 4391);
  let b;
  const { send, tool } = a;
  try {
    await send('initialize', { protocolVersion: '2025-06-18', clientInfo: { name: 'claude-code' } });
    const names = (await send('tools/list')).tools.map(x => x.name);
    assert.equal(names.length, 32);
    assert.equal(new Set(names).size, names.length, 'nama tool tidak boleh dobel');
    await tool('simpan_master', { entity: 'items', data: { sku: 'A1', name: '=HYPERLINK("x")' } });
    await tool('catat_stok', { type: 'masuk', sku: 'A1', qty: 3, to: 'UTAMA' });
    assert.equal((await tool('cek_stok', { q: 'A1' }))[0].on_hand, 3);
    assert.equal((await tool('log_stok'))[0].via, 'chat (claude-code)', 'log menyebut aplikasi yang mengubah');
    await assert.rejects(tool('catat_stok', { type: 'keluar', sku: 'A1', qty: 99, from: 'UTAMA' }), /tidak cukup/);
    const out = path.join(home, 's.xlsx');
    assert.equal((await tool('export_excel', { report: 'stok', out })).baris, 1);
    await assert.rejects(tool('export_excel', { report: 'stok', out }), /sudah ada/);
    // order dan opname dari chat
    const po = await tool('simpan_order', { vendor: 'PT Uji', warehouse: 'UTAMA', lines: [{ sku: 'A1', qty: 2 }] });
    assert.match(po.number, /^PO/);
    await tool('status_order', { id: po.id, status: 'dipesan' });
    assert.equal((await tool('lihat_order', { status: 'dipesan' }))[0].vendor, 'PT Uji');
    const so = await tool('simpan_opname', { warehouse: 'UTAMA' });
    await tool('simpan_opname', { id: so.id, lines: [{ sku: 'A1', counted: 7 }] });
    await tool('simpan_opname', { id: so.id, lines: [] });
    assert.equal((await tool('lihat_opname', { id: so.id }))[0].lines.find(l => l.sku === 'A1').counted, 7, 'hitungan lama tidak hilang');
    for (const report of ['order', 'opname', 'stok', 'vendor']) {
      const file = path.join(home, `${report}.xlsx`);
      assert.ok((await tool('export_excel', { report, out: file })).baris >= 1, report);
    }
    assert.ok(Array.isArray(await tool('daftar_laporan')));
    await assert.rejects(tool('import_barang', { file: path.join(home, 'web-token'), commit: false }), /harus .json/);
    await assert.rejects(tool('import_barang', { file: '/hosts.json', commit: false }), /tidak diizinkan/);
    // quotation dari denah per lantai; revisi tidak memindahkan gudang atau menghapus fee
    await tool('simpan_master', { entity: 'items', data: { sku: 'D1', name: 'lampu', sell_price: 100 } });
    await tool('simpan_master', { entity: 'warehouses', data: { code: 'SBY', name: 'SBY' } });
    const plan = await tool('simpan_denah', { name: 'Rumah Uji', customer: 'Bu Uji', design: { rooms: [], items: [{ symbol: 'lampu', sku: 'D1', room: 'Tamu', x: 1, y: 1 }, { symbol: 'lampu', sku: 'D1', room: 'Tidur', floor: 2, x: 1, y: 1 }] } });
    const quo = await tool('simpan_quotation', { design_id: plan.id, floor: 2, wh: 'SBY', fee_design: 10 });
    assert.deepEqual([quo.project, quo.customer, quo.lines.map(l => [l.room, Number(l.qty)])], ['Rumah Uji', 'Bu Uji', [['Lantai 2 - Tidur', 1]]]);
    assert.equal((await tool('cek_kebutuhan', { design_id: plan.id })).lines.length, 2);
    const rev = await tool('simpan_quotation', { number: quo.number, lines: [{ sku: 'D1', qty: 3 }] });
    assert.deepEqual([rev.warehouse, Number(rev.fee_design), rev.project], ['SBY', 10, 'Rumah Uji'], 'revisi mempertahankan data');
    assert.equal((await tool('cek_proyek', { number: quo.number })).warehouse, 'SBY');

    // web
    const web = await tool('buka_web');
    const { origin, searchParams } = new URL(web.url);
    const token = searchParams.get('k');
    const sign = (purpose, data) => createHmac('sha256', token).update(`${purpose}:${data}`).digest('hex');
    const body = '{"action":"me","p":{}}';
    const call = headers => fetch(origin + '/rpc', { method: 'POST', headers: { 'x-wirely': '1', ...headers }, body });
    assert.equal((await fetch(web.url)).status, 200);
    assert.equal((await call({ 'x-wirely-token': token })).status, 200);
    assert.equal((await call({})).status, 403, 'tanpa token ditolak');
    assert.equal((await call({ 'x-wirely-token': 'salah' })).status, 403);
    const ts = String(Date.now());
    assert.equal((await call({ 'x-wirely-time': ts, 'x-wirely-sign': sign('rpc', ts + body) })).status, 200);
    const { proof } = await (await fetch(origin + '/who?n=' + encodeURIComponent(ts + body))).json();
    assert.equal((await call({ 'x-wirely-time': ts, 'x-wirely-sign': proof })).status, 403, 'jawaban /who tidak bisa dipakai');
    for (const p of ['/', '/app.js', '/domain/format.js', '/components/grid.js', '/styles/tokens.css', '/components/chat-panel.js']) assert.equal((await get(4391, p)).statusCode, 200, p);
    for (const p of ['/../rust/Cargo.toml', '/..%2fpackage.json', '/domain/../../package.json', '/%2e%2e/package.json', '/domain/.hidden.js', '//etc/hosts', '/domain']) assert.equal((await get(4391, p)).statusCode, 404, p);
    assert.equal((await get(4391, '/', { host: 'jahat.example' })).statusCode, 403, 'Host asing ditolak');
    const { headers } = await get(4391, '/');
    assert.match(headers['content-security-policy'], /script-src 'self';/);
    assert.match(headers['content-security-policy'], /frame-ancestors 'none'/);
    assert.equal(headers['x-content-type-options'], 'nosniff');
    assert.equal(headers['referrer-policy'], 'no-referrer');

    // chat: pertanyaan dari web, dijawab sesi MCP; sesi kedua meneruskan ke pemilik port
    const web_ = async (action, p = {}) => (await (await fetch(origin + '/rpc', { method: 'POST', headers: { 'x-wirely': '1', 'x-wirely-token': token }, body: JSON.stringify({ action, p }) })).json()).data;
    for (const session of [a, (b = mcp(home, 4391))]) {
      const waiting = session.tool('tunggu_chat');
      await web_('chat.ask', { text: 'stok A1?' });
      const { question } = await waiting;
      assert.equal(question.text, 'stok A1?');
      await session.tool('jawab_chat', { id: question.id, text: 'ada 3' });
      const { messages, online } = await web_('chat.list');
      assert.deepEqual([messages.at(-1).role, messages.at(-1).text, online], ['claude', 'ada 3', true]);
    }
  } finally {
    a.proc.kill();
    b?.proc.kill();
    fake.close();
    await rm(home, { recursive: true, force: true });
  }
});
