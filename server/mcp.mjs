#!/usr/bin/env node
// Server MCP (stdio) tanpa dependency. Claude Code dan Codex memakai file yang sama.
import { readFile, writeFile, realpath, mkdir, readdir, stat } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { backend, keep, HOME } from './backend.mjs';
import { xlsx } from '../web/xlsx.js';
import { designLines, missingAccessories } from '../web/domain/quotation.js';
import { cleanDesign } from '../web/domain/design.js';
import { stockReport, orderReport, opnameReport, mergeCounts } from '../web/domain/reports.js';

// "rak" laporan: semua export tanpa out tersimpan di sini supaya bisa dibuka lagi
const LIBRARY = keep(path.join(homedir(), 'Documents', 'Wirely'), path.join(homedir(), 'Documents', 'VoltCraft'));

const S = { type: 'string' }, N = { type: 'number' }, B = { type: 'boolean' };
const lines = { type: 'array', items: { type: 'object', properties: { sku: S, qty: N, room: S, price: N }, required: ['sku', 'qty'] } };
const obj = (properties = {}, required = []) => ({ type: 'object', properties, required });

// [nama, keterangan, schema, aksi, mengubahData]
const TOOLS = [
  ['cek_stok', 'Cari barang dan stoknya (total, per gudang, dipesan, tersedia, aksesoris wajib). low=true untuk yang habis/menipis.', obj({ q: S, grp: S, wh: S, low: B }), 'items.list'],
  ['catat_stok', 'Catat stok masuk (to), keluar (from), mutasi antar gudang (from+to), atau koreksi (satu gudang + note). Konfirmasi ke pengguna dulu.', obj({ type: { enum: ['masuk', 'keluar', 'mutasi', 'koreksi'] }, sku: S, qty: N, from: S, to: S, ref: S, note: S }, ['type', 'sku', 'qty']), 'stock.post', true],
  ['batalkan_stok', 'Batalkan satu transaksi stok yang salah (membuat transaksi kebalikan). Wajib ada alasan.', obj({ id: N, note: S }, ['id', 'note']), 'stock.reverse', true],
  ['log_stok', 'Riwayat keluar, masuk, mutasi: siapa, kapan, dari/ke gudang mana. Filter sku, type, wh, since, until (YYYY-MM-DD).', obj({ sku: S, type: S, wh: S, since: S, until: S, limit: N }), 'log.movements'],
  ['log_aktivitas', 'Audit perubahan data oleh tiap akun (sebelum dan sesudah). Hanya owner/admin.', obj({ tbl: S, actor: S, limit: N }), 'log.audit'],
  ['daftar_master', 'Daftar vendors, customers, warehouses, members (team), groups (grup barang), atau brands.', obj({ entity: { enum: ['vendors', 'customers', 'warehouses', 'members', 'groups', 'brands'] } }, ['entity']), 'master.list'],
  ['simpan_master', 'Tambah/ubah data. items: data {sku,name,brand,grp,sub_grp,uom,vendor,sell_price,cost,min_stock}. vendors/customers: {name,...}. warehouses: {code,name}. groups/brands: {name}. members: {email,name,role}.', obj({ entity: { enum: ['items', 'vendors', 'customers', 'warehouses', 'members', 'groups', 'brands'] }, data: { type: 'object' } }, ['entity', 'data']), 'master.save', true],
  ['atur_relasi', 'Relasi aksesoris: sku butuh/cocok/pengganti related_sku.', obj({ sku: S, related_sku: S, kind: { enum: ['butuh', 'cocok', 'pengganti'] }, qty: N, remove: B }, ['sku', 'related_sku', 'kind']), 'relations.save', true],
  ['import_barang', 'Import banyak barang + stok awal. Beri rows[] atau file (path JSON {rows,relations}). commit=false menampilkan preview; commit=true hanya setelah pengguna setuju.', obj({ rows: { type: 'array', items: { type: 'object' } }, relations: { type: 'array', items: { type: 'object' } }, file: S, commit: B }), 'import.items', true],
  ['cek_kebutuhan', 'Hitung daftar barang: stok cukup atau tidak, aksesoris yang kurang, subtotal, diskon, pajak, total. Tanpa lines, beri design_id (dan floor) untuk menghitung dari denah.', obj({ lines, design_id: N, floor: N, wh: S, discount_pct: N, tax_pct: N }), 'quote.check'],
  ['simpan_quotation', 'Buat quotation draft, atau revisi bila number diisi (semua baris diganti; isi rev dari lihat_quotation supaya perubahan orang lain tidak tertimpa; baris tanpa price memakai harga lama quotation itu; gudang, proyek, fee yang tidak dikirim tetap). Tanpa lines, design_id membuat baris dari denah: floor = satu lantai, kosong = semua, aksesoris wajib ikut. fee_design, fee_testcom (Rupiah) dan testcom_by bersifat INTERNAL (owner/admin), jangan pernah ditulis di teks, PDF, atau email untuk customer.', obj({ number: S, rev: N, customer: S, project: S, designer: S, wh: S, discount_pct: N, tax_pct: N, notes: S, design_id: N, floor: N, fee_design: N, fee_testcom: N, testcom_by: S, lines }), 'quote.save', true],
  ['lihat_quotation', 'Satu quotation (number) atau daftar (opsional status).', obj({ number: S, status: S }), null],
  ['status_quotation', 'Ubah status: draft > disetujui > terkirim > deal (stok dipesan) > selesai (stok keluar dari gudang wh; ditolak kalau kurang). hold = ditunda (pesanan stok dilepas), lanjut = kembali ke status sebelum hold, atau batal. Konfirmasi dulu.', obj({ number: S, status: { enum: ['disetujui', 'terkirim', 'deal', 'selesai', 'batal', 'hold', 'lanjut'] }, wh: S }, ['number', 'status']), 'quote.status', true],
  ['cek_proyek', 'Kesiapan stok satu quotation/proyek: kebutuhan per barang, tersedia tiap gudang, kurang di gudang quotation, sedang di-order, dan daftar PO terkait.', obj({ number: S }, ['number']), 'quote.stock'],
  ['catat_pembayaran', 'Catat pembayaran yang sudah diterima.', obj({ number: S, amount: N, date: S, ref: S }, ['number', 'amount']), 'payment.add', true],
  ['batalkan_pembayaran', 'Batalkan pembayaran yang salah input (membuat baris minus). id dari lihat_quotation → payments. Hanya owner/admin, wajib alasan. Konfirmasi dulu.', obj({ id: N, note: S }, ['id', 'note']), 'payment.reverse', true],
  ['lihat_tugas', 'Papan tugas proyek: status todo/doing/review/done, checklist, penanggung jawab, tenggat.', obj({ project: S }), 'task.list'],
  ['simpan_tugas', 'Tambah tugas proyek (project, title) atau ubah (id + kolom yang berubah saja). checklist mengganti seluruh daftar. due format YYYY-MM-DD.', obj({ id: N, project: S, title: S, status: { enum: ['todo', 'doing', 'review', 'done'] }, checklist: { type: 'array', items: { type: 'object', properties: { t: S, done: B }, required: ['t'] } }, assignee: S, due: S, tags: S, note: S }), 'task.save', true],
  ['dashboard', 'Ringkasan stok, penjualan, piutang, barang yang perlu dipesan.', obj(), 'dashboard'],
  ['lihat_denah', 'Daftar denah, atau isi satu denah bila id diisi.', obj({ id: N }), null],
  ['simpan_denah', 'Buat/ubah denah listrik. Satuan meter, x ke kanan, y ke bawah. design={unit:"m"|"ft", rooms:[{name,x,y,w,h}], openings:[{kind:"pintu"|"jendela",x,y,w,rot}] (di garis dinding; rot 0=dinding bawah, 90=kiri, 180=atas, 270=kanan), items:[{symbol,sku?,x,y,room}], wires:[{type:"lampu"|"daya",points:[[x,y],...]}], furniture:[{type,x,y,rot}]}. symbol: lampu, downlight, lampu_dinding, tube, kipas, exhaust, stopkontak6, stopkontak16, saklar, saklar2, saklar3, db, panel, gateway, relay, sensor, cctv, ap, ac. furniture type: sofa, kasur, meja_makan, meja, kursi, lemari, kompor, wastafel, kloset, mesin_cuci, tangga, lift. Untuk ubah sertakan id, rev terbaru, dan SELURUH isi.', obj({ id: N, rev: N, name: S, customer: S, design: obj({ unit: S, rooms: { type: 'array' }, openings: { type: 'array' }, items: { type: 'array' }, wires: { type: 'array' }, furniture: { type: 'array' } }, ['rooms', 'items']) }, ['design']), 'design.save', true],
  ['lihat_order', 'Daftar purchase order ke vendor (number, vendor, gudang, status, barang, serta quotation, project, customer, quotation_status bila untuk proyek). Filter id, vendor, status, atau quotation.', obj({ id: N, vendor: S, quotation: S, status: { enum: ['draft', 'dipesan', 'diterima', 'batal'] } }), null],
  ['simpan_order', 'Buat draft purchase order (vendor, warehouse, lines), atau ubah draft (id; lines mengganti seluruh daftar). Isi quotation (nomor) bila order untuk proyek. Konfirmasi dulu.', obj({ id: N, vendor: S, warehouse: S, note: S, quotation: S, lines: { type: 'array', items: obj({ sku: S, qty: N, cost: N }, ['sku', 'qty']) } }), 'po.save', true],
  ['status_order', 'Ubah status purchase order: draft > dipesan > diterima (stok masuk otomatis), atau batal. Konfirmasi dulu.', obj({ id: N, status: { enum: ['dipesan', 'diterima', 'batal'] } }, ['id', 'status']), 'po.status', true],
  ['lihat_opname', 'Daftar stok opname dengan jumlah sistem dan fisik per barang. Filter id atau status.', obj({ id: N, status: { enum: ['draft', 'selesai', 'batal'] } }), null],
  ['simpan_opname', 'Mulai stok opname satu gudang (warehouse), atau isi hasil hitung (id, lines sku + counted). Boleh sebagian; hitungan lain tidak hilang.', obj({ id: N, warehouse: S, note: S, lines: { type: 'array', items: obj({ sku: S, counted: N }, ['sku', 'counted']) } }), 'opname.save', true],
  ['status_opname', 'Selesaikan stok opname (stok dikoreksi sesuai hitungan fisik) atau batalkan. Tampilkan selisih dan konfirmasi dulu.', obj({ id: N, status: { enum: ['selesai', 'batal'] } }, ['id', 'status']), 'opname.status', true],
  ['export_excel', 'Simpan laporan ke file .xlsx di Documents/Wirely. report: stok, order, opname, log, vendor, customer, atau quotation (isi number). order/opname bisa dibatasi dengan id.', obj({ report: { enum: ['stok', 'order', 'opname', 'log', 'vendor', 'customer', 'quotation'] }, number: S, id: N, out: S }, ['report']), null],
  ['daftar_laporan', 'File laporan Excel yang pernah dibuat (Documents/Wirely), terbaru dulu.', obj(), null],
  ['buka_web', 'Alamat web Wirely (tabel, dashboard, quotation, denah 2D/3D).', obj(), null],
];

// Tool chat bisa dipengaruhi isi dokumen/email, jadi akses file dibatasi:
// hanya di folder pengguna (kecuali ~/Library) atau tmp, dan bukan folder/file tersembunyi.
async function safePath(target) {
  const abs = path.resolve(target);
  const real = path.join(await realpath(path.dirname(abs)), path.basename(abs));
  const file = await realpath(real).catch(e => { if (e.code === 'ENOENT') return real; throw e; });
  for (const root of [homedir(), tmpdir()]) {
    const rel = path.relative(await realpath(root), file);
    const parts = rel.split(path.sep);
    if (rel && !path.isAbsolute(rel) && !parts.some(s => s.startsWith('.')) && !['Library', 'AppData'].includes(parts[0])) return file;
  }
  throw new Error('Lokasi file tidak diizinkan: ' + abs);
}

// Baris dari denah, dan hal yang tidak boleh berubah diam-diam saat revisi.
async function quoteArgs(call, args) {
  const next = { ...args };
  if (next.design_id && !next.lines) {
    const d = await call('design.get', { id: next.design_id });
    const lines = designLines(cleanDesign(d.data), next.floor);
    if (!lines.length) throw new Error('Denah itu belum punya barang (SKU) di lantai tersebut.');
    next.lines = [...lines, ...missingAccessories(lines, await call('items.list', {}))];
    if (!next.number) { next.project ??= d.name; next.customer ??= d.customer; }
  }
  // tanpa wh, database memakai UTAMA: revisi harus tetap di gudang quotation itu
  if (next.number && !next.wh) next.wh = (await call('quote.get', { number: next.number })).warehouse;
  return next;
}

// aplikasi yang memakai (Claude Code, Codex, ...) ikut tercatat di log
let via = 'chat';

async function run(name, args) {
  const tool = TOOLS.find(t => t[0] === name);
  if (!tool) throw new Error('Tool tidak dikenal: ' + name);
  const { rpc, url, mode } = await backend();
  const call = (action, p) => rpc(action, { ...p, _via: via });
  if (name === 'buka_web') return { url, mode, ...(mode === 'lokal'
    ? { catatan: `Data lokal di ${path.join(HOME, 'db')} (belum tersambung Supabase).`, cara_sambung: `node "${fileURLToPath(new URL('../scripts/connect.mjs', import.meta.url))}"` }
    : { catatan: 'Tersambung Supabase.' }) };
  if (name === 'simpan_quotation' || (name === 'cek_kebutuhan' && args.design_id)) args = await quoteArgs(call, args);
  if (name === 'lihat_quotation') return args.number ? call('quote.get', args) : call('quote.list', args);
  if (name === 'lihat_denah') return args.id ? call('design.get', args) : call('design.list', {});
  const pick = list => list.filter(x => (args.id == null || x.id === args.id) && (!args.status || x.status === args.status) && (!args.vendor || x.vendor === args.vendor) && (!args.quotation || x.quotation === args.quotation));
  if (name === 'lihat_order') return pick(await call('po.list', {}));
  if (name === 'lihat_opname') return pick(await call('opname.list', {}));
  if (name === 'simpan_opname') {
    let { id, lines } = args, made;
    if (!id) { made = await call('opname.save', args); id = made.id; if (!lines) return made; }
    const current = (await call('opname.list', {})).find(x => x.id === id);
    if (lines && current) lines = mergeCounts(current.lines, lines);
    return { ...made, ...await call('opname.save', { id, note: args.note, ...(lines && { lines }) }) };
  }
  if (name === 'daftar_laporan') {
    const names = (await readdir(LIBRARY).catch(() => [])).filter(f => f.endsWith('.xlsx'));
    const files = await Promise.all(names.map(async f => ({ file: path.join(LIBRARY, f), dibuat: (await stat(path.join(LIBRARY, f))).mtime.toISOString() })));
    return files.sort((a, b) => b.dibuat.localeCompare(a.dibuat)).slice(0, 50);
  }
  if (name === 'export_excel') {
    const reports = {
      stok: async () => stockReport(await call('items.list', {}), (await call('master.list', { entity: 'warehouses' })).map(w => w.code)),
      order: async () => orderReport(pick(await call('po.list', {}))),
      opname: async () => opnameReport(pick(await call('opname.list', {}))),
      log: () => call('log.movements', { limit: 5000 }),
      vendor: () => call('master.list', { entity: 'vendors' }),
      customer: () => call('master.list', { entity: 'customers' }),
      quotation: async () => (await call('quote.get', { number: args.number })).lines,
    };
    if (!Object.hasOwn(reports, args.report)) throw new Error('Laporan tidak dikenal: ' + args.report);
    const rows = await reports[args.report]();
    if (!args.out) await mkdir(LIBRARY, { recursive: true });
    const stamp = new Date().toLocaleString('sv').replace(/[ :]/g, '-');
    const out = await safePath(args.out || path.join(LIBRARY, `${args.report}-${stamp}.xlsx`));
    if (!out.endsWith('.xlsx')) throw new Error('Nama file harus berakhiran .xlsx');
    await writeFile(out, xlsx(rows), { flag: 'wx' });
    return { file: out, baris: rows.length };
  }
  if (name === 'import_barang' && args.file) {
    const file = await safePath(args.file);
    if (!file.endsWith('.json')) throw new Error('File import harus .json');
    let data;
    try { data = JSON.parse(await readFile(file, 'utf8')); }
    catch (e) { throw new Error(e.code === 'ENOENT' ? 'File tidak ada.' : 'File bukan JSON yang benar.'); }
    args = { ...data, commit: args.commit };
  }
  return call(tool[3], args);
}

const reply = (id, result, error) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, ...(error ? { error } : { result }) }) + '\n');

createInterface({ input: process.stdin }).on('line', async line => {
  let msg;
  try { msg = JSON.parse(line); } catch { return reply(null, null, { code: -32700, message: 'parse error' }); }
  const { id, method, params = {} } = msg;
  if (id === undefined) return; // notifikasi
  if (method === 'initialize' && params.clientInfo?.name) via = `chat (${String(params.clientInfo.name).slice(0, 40)})`;
  if (method === 'initialize') return reply(id, { protocolVersion: params.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'wirely', version: '0.3.17' } });
  if (method === 'ping') return reply(id, {});
  if (method === 'tools/list') return reply(id, { tools: TOOLS.map(([name, description, inputSchema, , writes]) => ({ name, description, inputSchema, annotations: { readOnlyHint: !writes && name !== 'export_excel' } })) });
  if (method !== 'tools/call') return reply(id, null, { code: -32601, message: 'method tidak dikenal' });
  try {
    const data = await run(params.name, params.arguments || {});
    reply(id, { content: [{ type: 'text', text: JSON.stringify(data) }] });
  } catch (e) {
    reply(id, { content: [{ type: 'text', text: 'Gagal: ' + e.message }], isError: true });
  }
});
// web server ikut berhenti saat sesi ditutup
process.stdin.on('end', () => setTimeout(() => process.exit(0), 200));
