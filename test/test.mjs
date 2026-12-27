import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sign } from '../server/web.mjs';
import { buildSetup } from '../scripts/sql.mjs';
import { localDb } from '../server/backend.mjs';

test('stok, mutasi, quotation, log, hak akses', async () => {
  const { db, rpc } = await localDb();
  const stock = async sku => (await rpc('items.list', { q: sku }))[0];
  const imp = {
    rows: [
      { sku: 'LMP', name: 'Lampu', grp: 'Lighting', sell_price: 100000, cost: 60000, stock: 10 },
      { sku: 'DRV', name: 'Driver', grp: 'Driver & Power', sell_price: 50000, cost: 30000, stock: 2 },
    ],
    relations: [{ sku: 'LMP', related_sku: 'DRV', kind: 'butuh' }],
  };
  assert.equal((await rpc('import.items', imp)).committed, false);
  assert.equal((await rpc('items.list')).length, 0, 'preview tidak menulis');
  await rpc('import.items', { ...imp, commit: true });
  await rpc('import.items', { ...imp, commit: true });
  assert.equal((await stock('LMP')).on_hand, 10, 'import ulang tidak menggandakan stok');

  await rpc('master.save', { entity: 'warehouses', data: { code: 'BALI', name: 'Gudang Bali' } });
  const mv = await rpc('stock.post', { type: 'mutasi', sku: 'LMP', qty: 4, from: 'UTAMA', to: 'BALI' });
  assert.deepEqual((await stock('LMP')).per_gudang, { UTAMA: 6, BALI: 4 });
  await assert.rejects(rpc('stock.post', { type: 'keluar', sku: 'LMP', qty: 99, from: 'BALI' }), /tidak cukup/);
  await rpc('stock.reverse', { id: mv.id, note: 'salah gudang' });
  assert.deepEqual((await stock('LMP')).per_gudang, { UTAMA: 10, BALI: 0 });
  await assert.rejects(rpc('stock.reverse', { id: mv.id, note: 'lagi' }), /sudah dibatalkan/);
  await assert.rejects(db.query('delete from movements'), /tidak boleh/);

  const check = await rpc('quote.check', { lines: [{ sku: 'LMP', qty: 5 }], discount_pct: 10, tax_pct: 11 });
  assert.equal(check.total, 499500);
  assert.equal(check.warnings.length, 1, 'driver kurang harus diperingatkan');

  const q = await rpc('quote.save', { customer: 'Budi', lines: [{ sku: 'LMP', qty: 5 }, { sku: 'DRV', qty: 2 }], discount_pct: 10 });
  assert.equal(q.total, 540000);
  assert.equal((await stock('LMP')).available, 10, 'draft tidak memesan stok');
  await assert.rejects(rpc('quote.status', { number: q.number, status: 'deal' }), /tidak bisa/);
  for (const status of ['disetujui', 'terkirim', 'deal']) await rpc('quote.status', { number: q.number, status });
  assert.equal((await stock('LMP')).available, 5);
  await rpc('quote.status', { number: q.number, status: 'selesai' });
  assert.equal((await stock('LMP')).on_hand, 5);
  assert.equal((await rpc('payment.add', { number: q.number, amount: 200000 })).paid, 200000);
  assert.equal((await rpc('dashboard')).piutang, 340000);

  // salah input pembayaran: dibatalkan dengan baris minus, baris asli tetap ada
  const [pay] = (await rpc('quote.get', { number: q.number })).payments;
  await assert.rejects(rpc('payment.add', { number: q.number, amount: -5 }), /lebih dari 0/);
  await assert.rejects(rpc('payment.reverse', { id: pay.id }), /alasan/);
  assert.equal((await rpc('payment.reverse', { id: pay.id, note: 'salah nominal' })).paid, 0);
  await assert.rejects(rpc('payment.reverse', { id: pay.id, note: 'lagi' }), /sudah dibatalkan/);
  assert.equal((await rpc('dashboard')).piutang, 540000);
  await assert.rejects(db.query('delete from payments'), /tidak boleh/);

  // revisi tanpa menyebut harga mempertahankan harga khusus
  const khusus = await rpc('quote.save', { customer: 'Budi', lines: [{ sku: 'LMP', qty: 2, price: 80000, room: 'Tamu' }, { sku: 'LMP', qty: 1, price: 70000, room: 'Dapur' }] });
  await rpc('master.save', { entity: 'items', data: { sku: 'LMP', sell_price: 120000 } });
  const rev = await rpc('quote.save', { number: khusus.number, lines: [{ sku: 'LMP', qty: 3, room: 'Dapur' }, { sku: 'LMP', qty: 1, room: 'Teras' }, { sku: 'DRV', qty: 1 }] });
  assert.deepEqual(rev.lines.map(l => l.price), [70000, 80000, 50000]);
  assert.equal((await rpc('quote.save', { number: khusus.number, lines: [{ sku: 'LMP', qty: 1, price: 120000 }] })).total, 120000);

  const design = await rpc('design.save', { name: 'Rumah', design: { rooms: [], items: [{ sku: 'LMP', x: 1, y: 1 }] } });
  await rpc('design.save', { id: design.id, rev: 1, design: { rooms: [], items: [] } });
  await assert.rejects(rpc('design.save', { id: design.id, rev: 1, design: { rooms: [], items: [] } }), /orang lain/);

  assert.ok((await rpc('log.audit')).some(a => a.tbl === 'quotations' && a.actor === 'lokal@demo'));

  await rpc('master.save', { entity: 'members', data: { email: 'sales@x.id', role: 'sales' } });
  await assert.rejects(rpc('master.save', { entity: 'members', data: { email: 'lokal@demo', role: 'viewer' } }), /minimal satu owner/);
  await db.exec("select set_config('rc.email', 'sales@x.id', false)");
  assert.equal('cost' in (await stock('LMP')), false, 'sales tidak melihat modal');
  assert.equal('hpp' in (await rpc('quote.get', { number: q.number })), false);
  await assert.rejects(rpc('stock.post', { type: 'masuk', sku: 'LMP', qty: 1, to: 'UTAMA' }), /Akses ditolak/);
  await assert.rejects(rpc('log.audit'), /Akses ditolak/);
  await db.exec("select set_config('rc.email', 'asing@x.id', false)");
  await assert.rejects(rpc('items.list'), /belum terdaftar/);
  await db.close();
});

test('kunci akses seperti di Supabase: hanya rc() untuk yang login', async () => {
  const { db } = await localDb();
  // ulangi migrasi di database baru yang punya role ala Supabase
  const { readFile } = await import('node:fs/promises');
  await db.exec('drop schema public cascade; create schema public; grant usage on schema public to public; create role anon; create role authenticated;');
  for (const f of ['0001_voltcraft.sql', '0002_tugas.sql']) await db.exec(await readFile(new URL('../supabase/migrations/' + f, import.meta.url), 'utf8'));
  await db.exec("insert into members values ('a@x.id', 'A', 'owner', true); set role authenticated; set request.jwt.claims = '{\"email\":\"a@x.id\"}';");
  assert.equal((await db.query("select rc('me') r")).rows[0].r.role, 'owner');
  await assert.rejects(db.query('select * from members'), /permission denied/);
  await assert.rejects(db.query("select rc_move('masuk', 1, null, 1, 1, null, null)"), /permission denied/);
  assert.equal((await db.query("select rc('task.save', '{\"project\":\"P\",\"title\":\"T\"}') r")).rows[0].r.status, 'todo');
  await assert.rejects(db.query('select * from tasks'), /permission denied/);
  await assert.rejects(db.query("select rc_core('me', '{}')"), /permission denied/);
  await db.exec('reset role; set role anon;');
  await assert.rejects(db.query("select rc('me')"), /permission denied/);
  await db.close();
});

test('MCP stdio: daftar tool, panggil tool, export Excel', async () => {
  const home = await mkdtemp(path.join(tmpdir(), 'wirely-'));
  const { HOME } = await import('../server/backend.mjs');
  const { symlink } = await import('node:fs/promises');
  await symlink(path.join(HOME, 'deps'), path.join(home, 'deps'));
  const proc = spawn('node', [fileURLToPath(new URL('../server/mcp.mjs', import.meta.url))], {
    env: { ...process.env, WIRELY_HOME: home, WIRELY_PORT: '4391' }, stdio: ['pipe', 'pipe', 'inherit'],
  });
  const waiting = new Map();
  createInterface({ input: proc.stdout }).on('line', l => { const m = JSON.parse(l); waiting.get(m.id)?.(m.result); });
  let id = 0;
  const send = (method, params) => new Promise(r => { waiting.set(++id, r); proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const tool = async (name, args = {}) => {
    const r = await send('tools/call', { name, arguments: args });
    return r.isError ? Promise.reject(new Error(r.content[0].text)) : JSON.parse(r.content[0].text);
  };
  try {
    await send('initialize', { protocolVersion: '2025-06-18', clientInfo: { name: 'claude-code' } });
    const names = (await send('tools/list')).tools.map(x => x.name);
    assert.equal(names.length, 30);
    assert.equal(new Set(names).size, names.length, 'nama tool tidak boleh dobel');
    await tool('simpan_master', { entity: 'items', data: { sku: 'A1', name: '=HYPERLINK("x")' } });
    await tool('catat_stok', { type: 'masuk', sku: 'A1', qty: 3, to: 'UTAMA' });
    assert.equal((await tool('cek_stok', { q: 'A1' }))[0].on_hand, 3);
    assert.equal((await tool('log_stok'))[0].via, 'chat (claude-code)', 'log menyebut aplikasi yang mengubah');
    const out = path.join(home, 's.xlsx');
    assert.equal((await tool('export_excel', { report: 'stok', out })).baris, 1);
    await assert.rejects(tool('export_excel', { report: 'stok', out }), /EEXIST/);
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
    const web = await tool('buka_web');
    const { origin, searchParams } = new URL(web.url);
    const token = searchParams.get('k');
    const body = '{"action":"me","p":{}}';
    const rpc = headers => fetch(origin + '/rpc', { method: 'POST', headers: { 'x-wirely': '1', ...headers }, body });
    assert.equal((await fetch(web.url)).status, 200);
    assert.equal((await rpc({ 'x-wirely-token': token })).status, 200);
    assert.equal((await rpc({})).status, 403, 'tanpa token ditolak');
    assert.equal((await rpc({ 'x-wirely-token': 'salah' })).status, 403);
    const ts = String(Date.now());
    assert.equal((await rpc({ 'x-wirely-time': ts, 'x-wirely-sign': sign(token, 'rpc', ts + body) })).status, 200);
    const { proof } = await (await fetch(origin + '/who?n=' + encodeURIComponent(ts + body))).json();
    assert.equal((await rpc({ 'x-wirely-time': ts, 'x-wirely-sign': proof })).status, 403, 'jawaban /who tidak bisa dipakai');
    assert.equal((await fetch(origin + '/../server/mcp.mjs')).status, 404);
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
  } finally {
    proc.kill();
    await rm(home, { recursive: true, force: true });
  }
});

test('tugas proyek: ubah sebagian, hak akses', async () => {
  const { db, rpc } = await localDb();
  const a = await rpc('task.save', { project: 'Rumah A', title: 'Survey', checklist: [{ t: 'ukur', done: false }] });
  const b = await rpc('task.save', { id: a.id, status: 'doing' });
  assert.deepEqual([b.title, b.status, b.checklist.length], ['Survey', 'doing', 1]);
  await assert.rejects(rpc('task.save', { id: a.id, title: ' ' }), /wajib/);
  await assert.rejects(rpc('task.save', { project: 'Rumah A' }), /wajib/);
  assert.equal((await rpc('task.list', { project: 'rumah a' })).length, 1);
  await db.exec("insert into members values ('v@x.id', 'V', 'viewer', true); select set_config('rc.email', 'v@x.id', false)");
  assert.equal((await rpc('task.list')).length, 1);
  await assert.rejects(rpc('task.delete', { id: a.id }), /Akses ditolak/);
  await db.close();
});

test('data contoh bisa dimuat utuh', async () => {
  const { readFile } = await import('node:fs/promises');
  const x = JSON.parse(await readFile(new URL('../web/contoh.json', import.meta.url), 'utf8'));
  const { db, rpc } = await localDb();
  await rpc('import.items', { rows: x.rows, relations: x.relations, commit: true });
  await rpc('design.save', { name: x.design.name, customer: x.design.customer, design: x.design.data });
  assert.ok((await rpc('quote.save', x.quotation)).total > 0);
  for (const task of x.tasks) await rpc('task.save', task);
  await db.close();
});

test('inventory: purchase order dan stok opname', async () => {
  const { rpc } = await localDb();
  const onHand = async () => (await rpc('items.list', { q: 'KBL' }))[0].on_hand;
  await rpc('master.save', { entity: 'items', data: { sku: 'KBL', name: 'Kabel', cost: 1000 } });

  const po = await rpc('po.save', { vendor: 'PT Uji', warehouse: 'UTAMA' });
  await assert.rejects(rpc('po.status', { id: po.id, status: 'dipesan' }), /kosong/);
  await assert.rejects(rpc('po.save', { id: po.id, lines: [{ sku: 'KBL', qty: 1 }, { sku: 'kbl', qty: 2 }] }), /dua kali/);
  await rpc('po.save', { id: po.id, lines: [{ sku: 'KBL', qty: 10, cost: 900 }] });
  assert.equal((await rpc('po.list'))[0].total, 9000);
  await assert.rejects(rpc('po.status', { id: po.id, status: 'diterima' }), /tidak bisa/);
  await rpc('po.status', { id: po.id, status: 'dipesan' });
  assert.equal(await onHand(), 0, 'belum diterima, stok belum berubah');
  await rpc('po.status', { id: po.id, status: 'diterima' });
  assert.equal(await onHand(), 10);
  await assert.rejects(rpc('po.status', { id: po.id, status: 'diterima' }), /tidak bisa/);

  const so = await rpc('opname.save', { warehouse: 'UTAMA' });
  await assert.rejects(rpc('opname.status', { id: so.id, status: 'selesai' }), /Belum ada/);
  await rpc('opname.save', { id: so.id, lines: [{ sku: 'KBL', counted: 7 }] });
  await rpc('opname.status', { id: so.id, status: 'selesai' });
  assert.equal(await onHand(), 7);
  assert.equal((await rpc('opname.list'))[0].lines[0].system, 10);
  await assert.rejects(rpc('opname.save', { id: so.id, lines: [] }), /tidak bisa/);
});

test('log bisa diminta per rentang tanggal', async () => {
  const { rpc } = await localDb();
  await rpc('master.save', { entity: 'items', data: { sku: 'LOG', name: 'Uji log' } });
  await rpc('stock.post', { type: 'masuk', sku: 'LOG', qty: 1, to: 'UTAMA' });
  for (const action of ['log.movements', 'log.audit']) {
    assert.ok((await rpc(action, { since: '2000-01-01' })).length > 0, action);
    assert.equal((await rpc(action, { until: '2000-01-01' })).length, 0, action + ' di luar rentang');
  }
});

test('kode gudang tidak boleh memuat HTML', async () => {
  const { db, rpc } = await localDb();
  const save = code => rpc('master.save', { entity: 'warehouses', data: { code, name: 'G' } });
  for (const code of ['x"><img src=x onerror=alert(1)>', "a'b", 'a&b']) await assert.rejects(save(code), /kode_gudang/);
  await save('BALI 2/A-1_b.');
  await db.close();
});

test('setup.sql: install baru, jalan ulang, dan update dari pasang manual', async () => {
  const { readFile, readdir } = await import('node:fs/promises');
  const read = f => readFile(new URL('../supabase/' + f, import.meta.url), 'utf8');
  const setup = await read('setup.sql');
  assert.equal(setup, await buildSetup(), 'setup.sql basi: jalankan npm run sql');
  const files = (await readdir(new URL('../supabase/migrations/', import.meta.url))).filter(f => f.endsWith('.sql')).sort();
  for (const manual of [0, 2, files.length]) { // baru, pasang manual sebagian, pasang manual lengkap
    const { db } = await localDb();
    await db.exec('drop schema public cascade; create schema public; grant usage on schema public to public;');
    await db.exec('do $$ begin create role anon; create role authenticated; exception when duplicate_object then null; end $$');
    for (const f of files.slice(0, manual)) await db.exec(await read('migrations/' + f));
    await db.exec(setup);
    await db.exec(setup);
    assert.deepEqual((await db.query('select name from rc_migrations order by name')).rows.map(r => r.name), files);
    await db.exec("insert into members values ('a@x.id', 'A', 'owner', true); set role authenticated; set request.jwt.claims = '{\"email\":\"a@x.id\"}';");
    for (const action of ['me', 'task.list', 'po.list', 'log.audit']) await db.query('select rc($1)', [action]);
    await assert.rejects(db.query('select * from rc_migrations'), /permission denied/);
    await assert.rejects(db.query("select rc_core('me', '{}')"), /permission denied/);
    await db.close();
  }
});

test('versi di web sama dengan package.json', async () => {
  const { readFile } = await import('node:fs/promises');
  const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url)));
  assert.equal((await import('../web/version.js')).VERSION, version);
});

test('impor-data-asli.sql memindahkan data asli tanpa menggandakan', async () => {
  const { readFile } = await import('node:fs/promises');
  const { db, rpc } = await localDb();
  const sql = await readFile(new URL('../supabase/impor-data-asli.sql', import.meta.url), 'utf8');
  await db.exec(sql);
  await db.exec(sql);
  await db.exec(`insert into impor.barang (sku, name, vendor, sell_price, cost) values ('REAL-1', 'Barang asli', 'PT Asli', 'Rp 150.000', '2,5');
    insert into impor.stok_awal values ('real-1', '', '12'), ('REAL-1', 'bali', '3');`);
  const run = async () => (await db.query('select impor.jalankan() r')).rows[0].r;
  assert.equal((await run()).stok_awal, 2);
  assert.equal((await run()).stok_awal, 0, 'jalan ulang tidak menambah stok');
  const [it] = await rpc('items.list', { q: 'REAL-1' });
  assert.deepEqual([it.on_hand, Number(it.sell_price), Number(it.cost), it.vendor], [15, 150000, 2.5, 'PT Asli']);
  await db.exec("insert into impor.barang (sku, name, sell_price) values ('REAL-2', 'Salah', 'seratus')");
  await assert.rejects(run(), /bukan angka/);
  assert.equal((await rpc('items.list', { q: 'REAL-2' })).length, 0);
});

// layar diterjemahkan ulang setiap berubah: hasil Inggris yang diterjemahkan lagi harus tetap sama, kalau tidak halaman macet
test('terjemahan Inggris stabil', async () => {
  globalThis.localStorage = { getItem: () => 'en' };
  const { t } = await import('../web/i18n.js?en');
  delete globalThis.localStorage;
  const src = readFileSync(new URL('../web/i18n.js', import.meta.url), 'utf8');
  const keys = src.split('const WORDS = `')[1].split('`;')[0].split(/[|\n]/).filter(Boolean).map(p => p.slice(0, p.indexOf('=', p.startsWith('=') ? 1 : 0)));
  const samples = [...keys, '1 item', '2 item   |   1 item dipilih', '3 baris · 2 kelompok', 'Halaman 1 / 2', 'Gudang UTAMA', 'Vendor baru', 'Filter Nama', 'Ubah vendor', 'Dibayar Rp 0', 'PO1 · Gudang UTAMA', 'Jumlah fisik A-1', 'Revisi Q1', 'Tandai selesai', 'Status:', '1 dari 2 tugas selesai', 'Piutang 2026', 'Tenggat 2026-01-01'];
  for (const s of samples) assert.equal(t(t(s)), t(s), s);
  assert.equal(t('Stok'), 'Stock');
});

test('pasang otomatis: tabel dibuat sekali, owner pertama terdaftar, proyek salah ditolak', async () => {
  const { migrate } = await import('../server/backend.mjs');
  const { db } = await localDb();
  await db.exec('drop schema public cascade; create schema public');
  const client = { query: async (sql, params) => params ? db.query(sql, params) : db.exec(sql), end: async () => {} };
  const cfg = { url: 'https://abc.supabase.co', email: 'a@b.co', db_url: 'postgresql://postgres.abc:x@pool:5432/postgres' };
  await migrate(cfg, async () => client);
  await migrate(cfg, async () => client);
  assert.equal((await db.query('select count(*)::int as n from rc_migrations')).rows[0].n, 15);
  assert.equal((await db.query("select count(*)::int as n from pg_proc where pronamespace = 'public'::regnamespace and proname like 'rc\\_%' and proconfig is null")).rows[0].n, 0);
  assert.deepEqual((await db.query('select email, role from members')).rows, [{ email: 'a@b.co', role: 'owner' }]);
  await assert.rejects(migrate({ ...cfg, db_url: 'postgresql://postgres.lain:x@pool:5432/postgres' }, async () => client), /bukan proyek/);
});

test('sambung satu langkah: config tersimpan hanya kalau login berhasil', async () => {
  const { createServer } = await import('node:http');
  const { readFile, stat } = await import('node:fs/promises');
  const fake = createServer((req, res) => {
    let raw = '';
    req.on('data', c => raw += c).on('end', () => {
      const bad = req.url.startsWith('/auth') && JSON.parse(raw).password !== 'benar';
      res.writeHead(bad ? 400 : 200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(bad ? { msg: 'Invalid login' } : { access_token: 't' }));
    });
  });
  await new Promise(r => fake.listen(4393, '127.0.0.1', r));
  const home = await mkdtemp(path.join(tmpdir(), 'wirely-'));
  const run = password => new Promise(done => {
    const proc = spawn('node', [fileURLToPath(new URL('../scripts/connect.mjs', import.meta.url))], { env: { ...process.env, WIRELY_HOME: home, WIRELY_VAULT: 'off' } });
    proc.stdin.end(`http://127.0.0.1:4393\nanon\na@b.co\n${password}\n\n`);
    proc.on('exit', done);
  });
  try {
    assert.equal(await run('salah'), 1);
    await assert.rejects(stat(path.join(home, 'config.json')));
    assert.equal(await run('benar'), 0);
    assert.deepEqual(JSON.parse(await readFile(path.join(home, 'config.json'), 'utf8')), { url: 'http://127.0.0.1:4393', anon_key: 'anon', email: 'a@b.co', password: 'benar' });
    if (process.platform !== 'win32') assert.equal((await stat(path.join(home, 'config.json'))).mode & 0o777, 0o600);
  } finally { fake.close(); }
});

test('koneksi database selalu memeriksa sertifikat server', async () => {
  const { pgOptions } = await import('../server/backend.mjs');
  const ca = fileURLToPath(new URL('../package.json', import.meta.url));
  const o = await pgOptions({ db_url: 'postgresql://postgres.abc:x@pool:5432/postgres?sslmode=no-verify', db_ca: ca });
  assert.equal(o.ssl.rejectUnauthorized, true);
  assert.match(o.ssl.ca, /wirely/);
  assert.doesNotMatch(o.connectionString, /sslmode/);
  await assert.rejects(pgOptions({ db_url: 'postgresql://x@pool/postgres' }), /sertifikat/);
});

test('master grup dan brand: bisa ditambah, terisi dari barang, ejaan disamakan', async () => {
  const { rpc } = await localDb();
  const names = async entity => (await rpc('master.list', { entity })).map(x => x.name);
  await rpc('master.save', { entity: 'groups', data: { name: 'Lampu' } });
  await rpc('master.save', { entity: 'items', data: { sku: 'G1', name: 'a', grp: 'lampu', brand: 'Merek A' } });
  assert.deepEqual(await names('groups'), ['Lampu']);
  assert.deepEqual(await names('brands'), ['Merek A']);
  assert.equal((await rpc('items.list'))[0].grp, 'Lampu', 'ejaan mengikuti master');
  await assert.rejects(rpc('master.save', { entity: 'brands', data: { name: '  ' } }), /wajib/);
  assert.ok((await names('vendors')).length === 0, 'aksi master lama tetap jalan');
});

test('quotation: fee desain, fee testcom, dan profit bersih hanya untuk owner/admin', async () => {
  const { db, rpc } = await localDb();
  await rpc('master.save', { entity: 'items', data: { sku: 'F1', name: 'x', sell_price: 1000, cost: 400 } });
  const q = await rpc('quote.save', { customer: 'C', lines: [{ sku: 'F1', qty: 10 }], fee_design: 1500, fee_testcom: 500, testcom_by: 'Budi' });
  assert.deepEqual([q.gross_profit, q.fee_design, q.fee_testcom, q.net_profit, q.testcom_by], [6000, 1500, 500, 4000, 'Budi']);
  const rev = await rpc('quote.save', { number: q.number, lines: [{ sku: 'F1', qty: 10 }] });
  assert.equal(rev.net_profit, 4000, 'revisi tanpa isian fee mempertahankan fee lama');
  assert.equal((await rpc('quote.list'))[0].net_profit, 4000);
  await db.query("update members set role = 'sales'");
  const seen = await rpc('quote.save', { number: q.number, lines: [{ sku: 'F1', qty: 10 }], fee_design: 1 });
  assert.ok(!('fee_design' in seen) && !('net_profit' in seen), 'sales tidak melihat fee');
  await db.query("update members set role = 'owner'");
  assert.equal((await rpc('quote.get', { number: q.number })).fee_design, 1500, 'sales tidak bisa mengubah fee');
});

test('quotation: hold, potong stok dari gudang pilihan, order terkait proyek', async () => {
  const { rpc } = await localDb();
  await rpc('master.save', { entity: 'items', data: { sku: 'H1', name: 'x', sell_price: 100 } });
  for (const code of ['SBY', 'BALI']) await rpc('master.save', { entity: 'warehouses', data: { code, name: code } });
  await rpc('stock.post', { type: 'masuk', sku: 'H1', qty: 3, to: 'SBY' });
  await rpc('stock.post', { type: 'masuk', sku: 'H1', qty: 4, to: 'BALI' });
  const q = await rpc('quote.save', { customer: 'C', project: 'Rumah A', wh: 'SBY', lines: [{ sku: 'H1', qty: 5 }] });
  const set = (status, extra) => rpc('quote.status', { number: q.number, status, ...extra });
  await set('disetujui');
  assert.equal((await set('hold')).status, 'hold');
  await assert.rejects(set('terkirim'), /tidak bisa/);
  assert.equal((await set('lanjut')).status, 'disetujui');
  await set('terkirim'); await set('deal');

  let need = await rpc('quote.stock', { number: q.number });
  assert.deepEqual([need.ready, need.lines[0].need, need.lines[0].short, need.lines[0].per_wh.SBY, need.lines[0].per_wh.BALI], [false, 5, 2, 3, 4]);
  await assert.rejects(set('selesai'), /H1 kurang 2/);

  const po = await rpc('po.save', { vendor: 'V', warehouse: 'SBY', quotation: q.number, lines: [{ sku: 'H1', qty: 2 }] });
  const [listed] = await rpc('po.list');
  assert.deepEqual([listed.id, listed.quotation, listed.project, listed.customer, listed.quotation_status], [po.id, q.number, 'Rumah A', 'C', 'deal']);
  assert.equal((await rpc('quote.stock', { number: q.number })).lines[0].on_order, 2);
  await assert.rejects(rpc('po.save', { vendor: 'V', warehouse: 'SBY', quotation: 'TIDAKADA', lines: [{ sku: 'H1', qty: 1 }] }), /tidak ada/);

  await rpc('stock.post', { type: 'mutasi', sku: 'H1', qty: 2, from: 'BALI', to: 'SBY' });
  assert.equal((await rpc('quote.stock', { number: q.number })).ready, true);
  assert.equal((await set('selesai', { wh: 'SBY' })).status, 'selesai');
  const stock = Object.fromEntries((await rpc('items.list', { wh: 'SBY' })).map(i => [i.sku, i.on_hand]));
  assert.equal(stock.H1, 0, 'stok gudang terpotong');
});

test('quotation deal menjadi tugas proyek', async () => {
  const { rpc } = await localDb();
  await rpc('master.save', { entity: 'items', data: { sku: 'T1', name: 'x', sell_price: 100 } });
  const make = async project => {
    const q = await rpc('quote.save', { customer: 'C', project, lines: [{ sku: 'T1', qty: 1 }] });
    for (const status of ['disetujui', 'terkirim']) await rpc('quote.status', { number: q.number, status });
    return status => rpc('quote.status', { number: q.number, status }).then(() => q.number);
  };
  const a = await make('Rumah A');
  assert.equal((await rpc('task.list')).length, 0, 'belum deal belum ada tugas');
  const number = await a('deal');
  const [task] = await rpc('task.list');
  assert.deepEqual([task.project, task.title, task.status, task.tags, task.checklist.length], ['Rumah A', 'Pekerjaan / Work ' + number, 'todo', number, 4]);
  await a('hold'); await a('lanjut');
  assert.equal((await rpc('task.list')).length, 1, 'tidak dobel');
  await a('batal');
  assert.equal((await rpc('task.list')).length, 1, 'tugas tidak dihapus walau batal');
});

test('revisi dengan versi lama ditolak, tidak menimpa', async () => {
  const { rpc } = await localDb();
  await rpc('master.save', { entity: 'items', data: { sku: 'R1', name: 'x', sell_price: 100 } });
  const q = await rpc('quote.save', { customer: 'C', lines: [{ sku: 'R1', qty: 1 }] });
  const save = (rev, qty) => rpc('quote.save', { number: q.number, rev, lines: [{ sku: 'R1', qty }] });
  await save(q.rev, 2);
  await assert.rejects(save(q.rev, 9), /sudah diubah orang lain/);
  assert.equal(Number((await rpc('quote.get', { number: q.number })).lines[0].qty), 2);
});

test('skill: semua tool chat dibahas, tidak ada nama tool karangan', async () => {
  const { readdirSync } = await import('node:fs');
  const root = new URL('../', import.meta.url);
  const skills = readdirSync(new URL('skills/', root)).filter(n => !n.startsWith('.')).map(n => readFileSync(new URL(`skills/${n}/SKILL.md`, root), 'utf8')).join('\n');
  const tools = [...readFileSync(new URL('server/mcp.mjs', root), 'utf8').matchAll(/^  \['([a-z_]+)', '/gm)].map(m => m[1]);
  assert.equal(tools.length, 30);
  assert.deepEqual(tools.filter(t => !skills.includes('`' + t + '`')), [], 'tool belum ada di skill');
  const verbs = /`((?:cek|catat|batalkan|log|daftar|simpan|atur|import|lihat|status|export|buka)_[a-z]+)`/g;
  assert.deepEqual([...skills.matchAll(verbs)].map(m => m[1]).filter(t => !tools.includes(t)), []);
});

test('skill HP: semua contoh aksi jalan di database, dengan bentuk SQL yang sama', async () => {
  const skill = readFileSync(new URL('../hp/wirely-hp/SKILL.md', import.meta.url), 'utf8');
  const { db, rpc } = await localDb();
  await rpc('master.save', { entity: 'items', data: { sku: 'A1', name: 'lampu', sell_price: 1000, cost: 500 } });
  await rpc('master.save', { entity: 'warehouses', data: { code: 'SBY', name: 'SBY' } });
  const email = (await db.query('select email from members limit 1')).rows[0].email;
  const template = skill.match(/```sql\n([\s\S]*?)```/)[1];
  const vars = {};
  const calls = [...skill.matchAll(/```text\n([\s\S]*?)```/g)].flatMap(m => m[1].trim().split('\n'));
  assert.ok(calls.length > 25);
  for (const line of calls) {
    const [, action, json] = line.match(/^(\S+) (.*)$/);
    const filled = json.replace(/"<(ID_\w+|REV\w*)>"/g, (_, k) => vars[k]).replace('<NOMOR>', vars.NOMOR);
    const body = JSON.stringify({ ...JSON.parse(filled), _via: 'chat (hp)' });
    const sql = template.replace("'EMAIL'", `'${email}'`).replace("'AKSI'", `'${action}'`).replace('{"_via": "chat (hp)"}', () => body);
    const out = (await db.exec(sql).catch(e => assert.fail(`${line}: ${e.message}`))).at(-2).rows[0].rc;
    if (action === 'stock.post') vars.ID_STOK ??= out.id;
    if (action === 'quote.save') { vars.NOMOR = out.number; vars.REV = out.rev; }
    if (action === 'payment.add') vars.ID_BAYAR = out.payments.at(-1).id;
    if (action === 'po.save') vars.ID_PO = out.id;
    if (action === 'design.save') { vars.ID_DENAH = out.id; vars.REV_DENAH = out.rev; }
    if (action === 'opname.save') vars.ID_OPNAME = out.id;
  }
  assert.equal((await db.query("select count(*)::int n from audit_log where via = 'chat (hp)'")).rows[0].n > 0, true);
});

test('nomor quotation tetap unik sesudah 999 dalam sebulan', async () => {
  const { db, rpc } = await localDb();
  await rpc('master.save', { entity: 'items', data: { sku: 'N1', name: 'x', sell_price: 1 } });
  const make = () => rpc('quote.save', { customer: 'C', lines: [{ sku: 'N1', qty: 1 }] });
  const first = await make();
  await db.query('update quotations set number = $1 where number = $2', [first.number.replace(/\d+$/, '999'), first.number]);
  const prefix = first.number.split('-')[0];
  assert.deepEqual([(await make()).number, (await make()).number], [`${prefix}-1000`, `${prefix}-1001`]);
});

test('halaman contoh: hanya baca, dan SQL-nya jalan di database', async () => {
  const page = readFileSync(new URL('../hp/halaman-contoh.html', import.meta.url), 'utf8');
  const sql = new Function('EMAIL', 'return ' + page.match(/const sql = (aksi => `[\s\S]*?`);/)[1])('lokal@demo');
  const { db } = await localDb();
  for (const action of ['items.list', 'quote.list']) assert.ok(Array.isArray((await db.exec(sql(action))).at(-2).rows[0].data));
  await assert.rejects(db.exec(sql('master.save').replace('{"_via": "halaman"}', '{"entity":"customers","data":{"name":"x"}}')), /read-only/);
});

test('nama lama: folder VoltCraft tetap dipakai sampai folder Wirely ada', async () => {
  const { keep } = await import('../server/backend.mjs');
  const ada = fileURLToPath(new URL('.', import.meta.url)), tidak = ada + 'tidak-ada';
  assert.equal(keep(tidak, ada), ada);
  assert.equal(keep(ada, tidak), ada);
  assert.equal(keep(tidak, tidak + '2'), tidak);
});

test('maket gudang 3D: gudang kosong tanpa palet, truk tetap di jalan dan berjalan mulus', async () => {
  const { warehouseScene, trucksAt, road } = await import('../web/components/warehouse-map.js');
  const scene = unit => warehouseScene([{ code: 'A', unit, sku: 1, nilai: 10 }]);
  const n = unit => scene(unit).batches.plain.length;
  assert.ok(n(5) > n(0));
  assert.ok(scene(5).batches.plain.every(Number.isFinite));
  assert.ok(trucksAt(scene(5), 3).every(Number.isFinite));
  const length = road(0, 40, 0).total;
  for (let s = 0; s < length; s += .5) {
    const a = road(0, 40, s), b = road(0, 40, s + .5);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) <= .51, 'truk melompat di ' + s);
    assert.ok(a.z > 21 && a.z < 34, 'keluar jalan di ' + s);
  }
});

test('ikon tombol: label aksi dapat ikon yang ada, selain itu tidak', async () => {
  const { iconFor } = await import('../web/components/button-icons.js');
  const { icon } = await import('../web/components/icon.js');
  for (const label of ['Muat ulang', '+ Gudang', 'Ubah pengaturan', 'Export Excel', 'Stok keluar', 'Mutasi', 'Hapus']) assert.doesNotMatch(icon(iconFor(label, x => x)), /undefined/, label);
  assert.equal(iconFor('Indonesia', x => x), undefined);
});

test('daftar riwayat diambil per halaman di database; tanpa limit tetap semua', async () => {
  const { rpc } = await localDb();
  await rpc('master.save', { entity: 'items', data: { sku: 'HAL-1', name: 'Barang halaman', sell_price: 10 } });
  await rpc('master.save', { entity: 'vendors', data: { name: 'Vendor Halaman' } });
  for (let i = 0; i < 3; i++) {
    await rpc('quote.save', { customer: 'Halaman', lines: [{ sku: 'HAL-1', qty: 1 }] });
    await rpc('po.save', { vendor: 'Vendor Halaman', warehouse: 'UTAMA', lines: [{ sku: 'HAL-1', qty: 1 }] });
    await rpc('opname.save', { warehouse: 'UTAMA' }).catch(() => {});
  }
  for (const action of ['quote.list', 'po.list', 'opname.list']) {
    const all = await rpc(action), first = await rpc(action, { limit: 2 }), rest = await rpc(action, { limit: 2, offset: 2 });
    assert.deepEqual([...first, ...rest], all.slice(0, 4), action);
    assert.equal(first.length, Math.min(2, all.length), action);
  }
  assert.equal((await rpc('quote.list')).length, 3);
});

test('log terkunci: SQL langsung tercatat, truncate dan log palsu ditolak', async () => {
  const { db } = await localDb();
  await db.exec("insert into customers (name) values ('Langsung'); delete from customers where name = 'Langsung'; insert into brands (name) values ('Merek uji')");
  const rows = (await db.query("select tbl, action, actor, via, ts from audit_log where via = 'sql langsung' and tbl in ('customers', 'brands') order by id")).rows;
  assert.deepEqual(rows.map(r => `${r.tbl} ${r.action}`), ['customers insert', 'customers delete', 'brands insert']);
  assert.ok(rows.every(r => r.actor && r.ts));
  for (const sql of ['truncate audit_log', 'truncate movements cascade', 'truncate customers cascade', 'delete from audit_log', "update audit_log set actor = 'x'",
    "insert into audit_log (tbl, action) values ('x', 'insert')"]) await assert.rejects(db.exec(sql), /tidak boleh/, sql);
});

test('avatar anggota: tersimpan, muncul di "me" dan daftar, nama aneh ditolak', async () => {
  const { rpc } = await localDb();
  const data = { email: 'lokal@demo', role: 'owner', name: 'Pengguna Lokal' };
  await rpc('master.save', { entity: 'members', data: { ...data, avatar: 'gudang' } });
  assert.equal((await rpc('me')).avatar, 'gudang');
  await rpc('master.save', { entity: 'members', data }); // tanpa avatar: tidak terhapus
  assert.equal((await rpc('master.list', { entity: 'members' }))[0].avatar, 'gudang');
  await assert.rejects(rpc('master.save', { entity: 'members', data: { ...data, avatar: '<img>' } }));
  await rpc('master.save', { entity: 'members', data: { ...data, avatar: '' } });
  assert.equal((await rpc('me')).avatar, null);
});

test('denah untuk chat: SVG per lantai, teks dari data tidak jadi markup atau rumus', async () => {
  const { planSvg, floorsOf, itemRows } = await import('../web/domain/plan.js');
  const design = { rooms: [{ name: '<script>x</script>', x: 0, y: 0, w: 4, h: 3 }, { name: 'Atas', x: 0, y: 0, w: 2, h: 2, floor: 2 }],
    items: [{ symbol: '__proto__', x: '"/><script>', y: 1, room: '=HYPERLINK(1)' }], openings: [{ kind: 'pintu', x: 2, y: 3, w: .9 }] };
  assert.deepEqual(floorsOf(design), [1, 2]);
  const svg = planSvg(design, 1, 'Rumah <b>');
  assert.match(svg, /^<svg /);
  assert.doesNotMatch(svg, /<script|<b>|NaN|undefined/);
  assert.match(svg, /Downlight: 1/);
  assert.equal(itemRows(design)[0].ruang, '=HYPERLINK(1)'); // teks biasa di sel xlsx
});

test('denah untuk chat: titik kabel dan lantai berisi markup dipaksa jadi angka', async () => {
  const { planSvg, floorsOf } = await import('../web/domain/plan.js');
  const design = { rooms: [{ x: 0, y: 0, w: 3, h: 3, floor: '"><script>' }], wires: [{ type: 'daya', points: [['"/><script>', 1], [2, '<b>']] }] };
  assert.deepEqual(floorsOf(design), [1]);
  assert.doesNotMatch(planSvg(design, 1), /<script|<b>|NaN/);
});

test('paket skill HP: nilai terisi, penggambar denah jalan dari isi zip', async () => {
  const { hpFiles } = await import('../scripts/pack-hp.mjs');
  const files = Object.fromEntries(hpFiles('abc123', 'a@b.co'));
  assert.match(files['wirely-hp/SKILL.md'], /rc\.email', 'a@b\.co'/);
  assert.doesNotMatch(files['wirely-hp/SKILL.md'] + files['wirely-hp/halaman.html'], /'(PROJECT_ID|EMAIL)'/);
  const dir = mkdtempSync(path.join(tmpdir(), 'hp-'));
  for (const [name, text] of Object.entries(files)) { mkdirSync(path.dirname(path.join(dir, name)), { recursive: true }); writeFileSync(path.join(dir, name), text); }
  writeFileSync(path.join(dir, 'denah.json'), JSON.stringify([{ rc: { name: 'Rumah Uji', data: { rooms: [{ name: 'Tamu', x: 0, y: 0, w: 4, h: 3 }], items: [] } } }]));
  execFileSync(process.execPath, ['wirely-hp/denah/domain/plan.js', 'denah.json', 'hasil'], { cwd: path.join(dir, 'wirely-hp', '..') });
  assert.match(readFileSync(path.join(dir, 'hasil', 'Rumah-Uji-lantai-1.svg'), 'utf8'), /TAMU/);
});

test('denah untuk chat: lantai pada kabel tidak bisa keluar folder atau menyisipkan markup', async () => {
  const { planSvg, floorsOf } = await import('../web/domain/plan.js');
  const design = { rooms: [], wires: [{ type: 'daya', floor: '/../../x<script>', points: [[0, 0], [1, 1]] }, { type: 'daya', floor: 99, points: [] }] };
  assert.deepEqual(floorsOf(design), [1, 20]);
  assert.doesNotMatch(planSvg(design, 1), /script|\.\./);
});
