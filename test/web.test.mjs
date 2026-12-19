// Tes domain (logika murni), struktur modul web, dan keamanan server web.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { request } from 'node:http';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startWeb } from '../server/web.mjs';
import { esc, rp, initials } from '../web/domain/format.js';
import { progress, summarizeProjects, parseChecklist, formatChecklist, isLate } from '../web/domain/tasks.js';
import { parseLines, formatLines, missingAccessories } from '../web/domain/quotation.js';
import { splitByWarehouse, warehouseTotals, sortSheets } from '../web/domain/stock.js';
import { lastWeek, serverRange } from '../web/domain/dates.js';
import { describeChange, stockEvent, userEvent } from '../web/domain/audit.js';
import { yearlySales, yearOptions } from '../web/domain/sales.js';
import { columns, matches, filterValues, sortRows, listRows, paginate } from '../web/domain/table.js';
import { cleanDesign } from '../web/domain/design.js';
import { stockReport, orderReport, opnameReport, mergeCounts } from '../web/domain/reports.js';
import { validate, toNumber } from '../web/domain/validate.js';

const WEB = fileURLToPath(new URL('../web/', import.meta.url));

test('format: teks pengguna tidak bisa menjadi HTML', () => {
  assert.equal(esc(`<img src=x onerror="a('b')">&`), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;');
  assert.equal(esc(null), '');
  assert.equal(rp(null), '–');
  assert.equal(rp(1500000), 'Rp 1.500.000');
  assert.equal(initials('budi santoso wijaya'), 'BS');
});

test('tugas: progres, ringkasan proyek, checklist, tenggat', () => {
  const list = parseChecklist('[x] ukur\n\n foto ');
  assert.deepEqual(list, [{ t: 'ukur', done: true }, { t: 'foto', done: false }]);
  assert.equal(formatChecklist(list), '[x] ukur\nfoto');
  assert.equal(progress({ checklist: list }), 50);
  assert.equal(progress({ status: 'done' }), 100);
  assert.deepEqual(summarizeProjects([{ project: 'B', status: 'done' }, { project: 'B', status: 'todo', checklist: list }, { project: 'A', status: 'todo' }]),
    [{ name: 'B', done: 1, total: 2, pct: 75, tint: 1 }, { name: 'A', done: 0, total: 1, pct: 0, tint: 0 }]);
  assert.equal(isLate({ due: '2026-01-01', status: 'doing' }, '2026-02-01'), true);
  assert.equal(isLate({ due: '2026-01-01', status: 'done' }, '2026-02-01'), false);
});

test('quotation: baris teks dan aksesoris wajib', () => {
  const lines = parseLines('LMP, 2, Tamu, 80000\n\nDRV,1');
  assert.deepEqual(lines, [{ sku: 'LMP', qty: 2, room: 'Tamu', price: 80000 }, { sku: 'DRV', qty: 1, room: undefined, price: undefined }]);
  assert.equal(formatLines(lines), 'LMP, 2, Tamu, 80000\nDRV, 1, , ');
  const items = [{ sku: 'LMP', butuh: ['DRV'] }];
  assert.deepEqual(missingAccessories([{ sku: 'LMP', qty: 3 }, { sku: 'DRV', qty: 1 }], items), [{ sku: 'DRV', qty: 2, room: 'Aksesoris' }]);
  assert.deepEqual(missingAccessories([{ sku: 'DRV', qty: 1 }], items), []);
});

test('stok: satu lembar per gudang dan total per gudang', () => {
  const rows = [{ sku: 'A', on_hand: 3, sell_price: 10, per_gudang: { U: 3, C: 0 } }, { sku: 'B', per_gudang: { U: 0, C: 0 } }];
  const split = splitByWarehouse(rows, ['U', 'C'], [[{ sku: 'A', on_hand: 3, reserved: 1, available: 2 }], []]);
  assert.deepEqual(split.map(r => [r.sku, r.gudang, r.available]), [['A', 'U', 2], ['B', '', undefined]]);
  assert.deepEqual(warehouseTotals([{ code: 'U' }], rows), [{ code: 'U', unit: 3, sku: 1, nilai: 30 }]);
  assert.deepEqual(sortSheets(['BALI', 'CABANG', 'UTAMA']), ['UTAMA', 'CABANG', 'BALI']);
});

test('tanggal, audit, dan penjualan per tahun', () => {
  assert.deepEqual(lastWeek(new Date('2026-03-10T12:00:00')), { from: '2026-03-04', to: '2026-03-10' });
  assert.deepEqual(serverRange({ from: '2026-03-10', to: '' }), { since: '2026-03-09' });
  assert.equal(describeChange({ before: { a: 1, b: 2 }, after: { a: 1, b: 3 } }), 'b: 2 → 3');
  const quotes = [{ date: '2026-02-01', status: 'deal', total: '100', paid: '40' }, { date: '2025-01-01', status: 'deal', total: 9, paid: 0 }];
  const y = yearlySales(quotes, 2026);
  assert.equal(y.piutang, 60);
  assert.deepEqual(y.perStatus.find(r => r.status === 'deal'), { status: 'deal', jumlah: 1, nilai: 100 });
  const groups = yearlySales(['draft', 'terkirim', 'batal'].map(status => ({ date: '2026-01-01', status, total: 5, paid: 0 })), 2026).perStatus;
  assert.deepEqual(groups.map(r => [r.status, r.jumlah, r.nilai]), [['draft', 2, 10], ['deal', 0, 0], ['hold', 0, 0], ['selesai', 0, 0], ['batal', 1, 5]]);
  assert.deepEqual(yearOptions([{ date: '2025-01-01' }], 2026), [2025, 2026, 2027, 2028]);
});

test('tabel: saring, urut, kelompok, halaman', () => {
  const [name, qty] = columns('name:Nama,qty:Jumlah');
  const rows = [{ name: 'b', qty: 10 }, { name: 'a', qty: 1 }];
  assert.deepEqual(rows.filter(r => matches(r, [name, qty], { qty: new Set(['1']) })).map(r => r.name), ['a'], 'nilai yang dicentang cocok persis');
  assert.deepEqual(filterValues(rows, [name, qty], { name: new Set(['b']) }, qty), ['10'], 'daftar mengikuti filter kolom lain');
  assert.deepEqual(filterValues(rows, [name, qty], { name: new Set(['b']) }, name), ['a', 'b']);
  assert.deepEqual(sortRows(rows, qty, 1).map(r => r.qty), [1, 10]);
  assert.deepEqual(listRows(rows, null, new Set(), null, 1).list.map(x => x.n), [1, 2]);
  const grouped = listRows(rows, name, new Set(['a']), null, 1);
  assert.deepEqual([grouped.groups, grouped.list.map(x => x.g ?? x.r.qty)], [2, ['a', 1, 'b']]);
  assert.deepEqual(paginate([1, 2, 3], 2, 9), { at: 1, pages: 2, view: [3] });
  assert.equal(paginate([], 0, 0).pages, 1);
});

test('validasi isian', () => {
  assert.equal(toNumber('Rp 1.500,5'), '1500.5');
  assert.equal(validate('req', ' ').error, 'Wajib diisi.');
  assert.equal(validate('money pct', '101').error, 'Maksimal 100.');
});

test('denah dari chat tidak bisa menyelipkan HTML lewat satuan atau angka', () => {
  const d = cleanDesign({ unit: '<img src=x onerror=alert(1)>', rooms: [{ name: 'A', x: '1', y: 0, w: '"><b>', h: 2 }], items: [] });
  assert.equal(d.unit, 'm');
  assert.deepEqual([d.rooms[0].x, d.rooms[0].w, d.rooms[0].h], [1, 0, 2]);
});

test('laporan Excel: kolom tetap, angka tetap angka, harga modal hanya bila dikirim', () => {
  const [row] = orderReport([{ number: 'PO1', date: '2026-01-01', vendor: 'V', warehouse: 'U', status: 'draft', lines: [{ sku: 'A', name: 'a', qty: '2' }] }]);
  assert.deepEqual(Object.keys(row), ['Nomor', 'Tanggal', 'Vendor', 'Gudang', 'Status', 'SKU', 'Nama', 'Jumlah', 'Catatan']);
  assert.equal(row.Jumlah, 2);
  assert.equal(opnameReport([{ lines: [{ sku: 'A', system: 5, counted: 3 }] }])[0].Selisih, -2);
  assert.equal(stockReport([{ sku: 'A', per_gudang: { U: 4 } }], ['U', 'C'])[0]['Gudang C'], 0);
  assert.deepEqual(mergeCounts([{ sku: 'A', counted: 1 }, { sku: 'B', counted: null }], [{ sku: 'B', counted: 2 }]), [{ sku: 'A', counted: 1 }, { sku: 'B', counted: 2 }]);
});

async function files(dir = WEB) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await files(p)); else out.push(p);
  }
  return out;
}

test('struktur: semua import ada, sintaks benar, domain bebas dari browser', async () => {
  for (const file of (await files()).filter(f => f.endsWith('.js'))) {
    const src = await readFile(file, 'utf8');
    execFileSync('node', ['--input-type=module', '--check'], { input: src });
    for (const [, spec] of src.matchAll(/from '(\.[^']+)'/g)) assert.ok(existsSync(path.join(path.dirname(file), spec)), `${path.relative(WEB, file)} → ${spec}`);
    const rel = path.relative(WEB, file);
    if (rel.startsWith('domain')) assert.doesNotMatch(src, /\b(document|window|localStorage|fetch)\b/, rel);
  }
  for (const [, href] of (await readFile(path.join(WEB, 'index.html'), 'utf8')).matchAll(/(?:href|src)="(?!https:)([^"]+)"/g)) assert.ok(existsSync(path.join(WEB, href)), href);
});

test('server web: folder modul terlayani, path traversal ditolak, header keamanan', async () => {
  const server = await startWeb(4392, async () => null, 'token');
  const get = p => new Promise((resolve, reject) => request({ host: '127.0.0.1', port: 4392, path: p }, res => { res.resume(); resolve(res); }).on('error', reject).end());
  try {
    for (const p of ['/', '/app.js', '/domain/format.js', '/components/grid.js', '/styles/tokens.css']) assert.equal((await get(p)).statusCode, 200, p);
    for (const p of ['/../server/mcp.mjs', '/..%2fserver%2fmcp.mjs', '/domain/../../package.json', '/%2e%2e/package.json', '/domain/.hidden.js', '//etc/hosts', '/domain', '/server/web.mjs']) {
      assert.equal((await get(p)).statusCode, 404, p);
    }
    const { headers } = await get('/');
    assert.match(headers['content-security-policy'], /script-src 'self';/);
    assert.match(headers['content-security-policy'], /frame-ancestors 'none'/);
    assert.equal(headers['x-content-type-options'], 'nosniff');
    assert.equal(headers['referrer-policy'], 'no-referrer');
  } finally {
    server.close();
  }
});

test('log jadi kejadian timeline', () => {
  const s = stockEvent({ type: 'mutasi', sku: 'A', name: 'Saklar', qty: '2', from: 'SBY', to: 'BALI' });
  assert.deepEqual([s.title, s.detail, s.subject], ['Mutasi gudang · A', 'Saklar: 2 SBY → BALI', 'A']);
  const u = userEvent({ action: 'update', tbl: 'items', row_key: 'A', actor: 'x@y.id', before: { a: 1 }, after: { a: 2 } });
  assert.deepEqual([u.title, u.detail, u.subject], ['Ubah barang · A', 'a: 1 → 2', 'x@y.id']);
});

test('tabel quotation: nama, total, dan stok per baris', async () => {
  const { lineInfo } = await import('../web/domain/quotation.js');
  const items = [{ sku: 'A', name: 'Saklar', sell_price: 100, available: 3 }];
  const [a, b, c] = lineInfo([{ sku: 'a', qty: 2 }, { sku: 'A', qty: 2, price: 50 }, { sku: 'X', qty: 1 }], items);
  assert.deepEqual([a.name, a.total, a.stock, a.short, b.total], ['Saklar', 200, 'kurang 1 (ada 3)', true, 100]);
  assert.equal(c.name, 'SKU tidak ada');
});

test('quotation dari denah: pilih lantai atau semua', async () => {
  const { designLines, designFloors } = await import('../web/domain/quotation.js');
  const data = { items: [{ sku: 'A', room: 'Tamu' }, { sku: 'A', room: 'Tamu', floor: 1 }, { sku: 'A', room: 'Tidur, Anak', floor: 2 }, { symbol: 'x', floor: 2 }] };
  assert.deepEqual(designFloors(data), [1, 2]);
  assert.deepEqual(designLines(data), [{ sku: 'A', room: 'Lantai 1 - Tamu', qty: 2 }, { sku: 'A', room: 'Lantai 2 - Tidur  Anak', qty: 1 }]);
  assert.deepEqual(designLines(data, 2).map(l => l.qty), [1]);
  assert.equal(designLines({ items: [{ sku: 'A', room: 'Tamu' }] })[0].room, 'Tamu', 'satu lantai tanpa awalan');
});

test('keluarkan barang langsung: langkah status yang tersisa', async () => {
  const { releaseSteps } = await import('../web/domain/quotation.js');
  assert.deepEqual(releaseSteps('draft'), ['disetujui', 'terkirim', 'deal', 'selesai']);
  assert.deepEqual(releaseSteps('terkirim'), ['deal', 'selesai']);
  assert.deepEqual(releaseSteps('deal'), ['selesai']);
  for (const s of ['selesai', 'batal', 'hold']) assert.deepEqual(releaseSteps(s), []);
});

test('log: perubahan dibaca per kolom, bukan JSON mentah', async () => {
  const { changes, describeChange } = await import('../web/domain/audit.js');
  const r = { before: { checklist: [{ t: 'A', done: false }], note: null, updated_at: '1' }, after: { checklist: [{ t: 'A', done: true }], note: 'ok', updated_at: '2' } };
  assert.deepEqual(changes(r), [{ field: 'checklist', before: ['○ A'], after: ['✓ A'] }, { field: 'note', before: ['–'], after: ['ok'] }]);
  assert.equal(describeChange(r), 'checklist diubah; note: – → ok');
  assert.deepEqual(changes({ after: { name: 'X' } }), [{ field: 'name', before: ['–'], after: ['X'] }]);
});

test('log stok punya rincian yang bisa dibuka', async () => {
  const { stockEvent } = await import('../web/domain/audit.js');
  const e = stockEvent({ type: 'masuk', sku: 'A', name: 'x', qty: '2', from: null, to: 'SBY' });
  assert.deepEqual(e.fields.slice(2, 5), [['Jumlah', 2], ['Dari gudang', '–'], ['Ke gudang', 'SBY']]);
  assert.equal(e.raw.sku, 'A');
});
