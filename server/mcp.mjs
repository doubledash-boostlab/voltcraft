#!/usr/bin/env node
// Server MCP (stdio) tanpa dependency. Claude Code dan Codex memakai file yang sama.
import { readFile, writeFile, realpath } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { backend } from './backend.mjs';
import { xlsx } from '../web/xlsx.js';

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
  ['daftar_master', 'Daftar vendors, customers, warehouses, atau members (team).', obj({ entity: { enum: ['vendors', 'customers', 'warehouses', 'members'] } }, ['entity']), 'master.list'],
  ['simpan_master', 'Tambah/ubah data. items: data {sku,name,brand,grp,sub_grp,uom,vendor,sell_price,cost,min_stock}. vendors/customers: {name,...}. warehouses: {code,name}. members: {email,name,role}.', obj({ entity: { enum: ['items', 'vendors', 'customers', 'warehouses', 'members'] }, data: { type: 'object' } }, ['entity', 'data']), 'master.save', true],
  ['atur_relasi', 'Relasi aksesoris: sku butuh/cocok/pengganti related_sku.', obj({ sku: S, related_sku: S, kind: { enum: ['butuh', 'cocok', 'pengganti'] }, qty: N, remove: B }, ['sku', 'related_sku', 'kind']), 'relations.save', true],
  ['import_barang', 'Import banyak barang + stok awal. Beri rows[] atau file (path JSON {rows,relations}). commit=false menampilkan preview; commit=true hanya setelah pengguna setuju.', obj({ rows: { type: 'array', items: { type: 'object' } }, relations: { type: 'array', items: { type: 'object' } }, file: S, commit: B }), 'import.items', true],
  ['cek_kebutuhan', 'Hitung daftar barang: stok cukup atau tidak, aksesoris yang kurang, subtotal, diskon, pajak, total.', obj({ lines, wh: S, discount_pct: N, tax_pct: N }, ['lines']), 'quote.check'],
  ['simpan_quotation', 'Buat quotation draft, atau revisi bila number diisi (semua baris diganti; baris tanpa price memakai harga lama quotation itu).', obj({ number: S, customer: S, project: S, designer: S, wh: S, discount_pct: N, tax_pct: N, notes: S, design_id: N, lines }, ['lines']), 'quote.save', true],
  ['lihat_quotation', 'Satu quotation (number) atau daftar (opsional status).', obj({ number: S, status: S }), null],
  ['status_quotation', 'Ubah status: draft > disetujui > terkirim > deal (stok dipesan) > selesai (stok keluar), atau batal.', obj({ number: S, status: { enum: ['disetujui', 'terkirim', 'deal', 'selesai', 'batal'] } }, ['number', 'status']), 'quote.status', true],
  ['catat_pembayaran', 'Catat pembayaran yang sudah diterima.', obj({ number: S, amount: N, date: S, ref: S }, ['number', 'amount']), 'payment.add', true],
  ['batalkan_pembayaran', 'Batalkan pembayaran yang salah input (membuat baris minus). id dari lihat_quotation → payments. Hanya owner/admin, wajib alasan. Konfirmasi dulu.', obj({ id: N, note: S }, ['id', 'note']), 'payment.reverse', true],
  ['lihat_tugas', 'Papan tugas proyek: status todo/doing/review/done, checklist, penanggung jawab, tenggat.', obj({ project: S }), 'task.list'],
  ['simpan_tugas', 'Tambah tugas proyek (project, title) atau ubah (id + kolom yang berubah saja). checklist mengganti seluruh daftar. due format YYYY-MM-DD.', obj({ id: N, project: S, title: S, status: { enum: ['todo', 'doing', 'review', 'done'] }, checklist: { type: 'array', items: { type: 'object', properties: { t: S, done: B }, required: ['t'] } }, assignee: S, due: S, tags: S, note: S }), 'task.save', true],
  ['dashboard', 'Ringkasan stok, penjualan, piutang, barang yang perlu dipesan.', obj(), 'dashboard'],
  ['lihat_denah', 'Daftar denah, atau isi satu denah bila id diisi.', obj({ id: N }), null],
  ['simpan_denah', 'Buat/ubah denah listrik. Satuan meter, x ke kanan, y ke bawah. design={unit:"m"|"ft", rooms:[{name,x,y,w,h}], openings:[{kind:"pintu"|"jendela",x,y,w,rot}] (di garis dinding; rot 0=dinding bawah, 90=kiri, 180=atas, 270=kanan), items:[{symbol,sku?,x,y,room}], wires:[{type:"lampu"|"daya",points:[[x,y],...]}], furniture:[{type,x,y,rot}]}. symbol: lampu, downlight, lampu_dinding, tube, kipas, exhaust, stopkontak6, stopkontak16, saklar, saklar2, saklar3, db, panel, gateway, relay, sensor, cctv, ap, ac. furniture type: sofa, kasur, meja_makan, meja, kursi, lemari, kompor, wastafel, kloset, mesin_cuci, tangga, lift. Untuk ubah sertakan id, rev terbaru, dan SELURUH isi.', obj({ id: N, rev: N, name: S, customer: S, design: obj({ unit: S, rooms: { type: 'array' }, openings: { type: 'array' }, items: { type: 'array' }, wires: { type: 'array' }, furniture: { type: 'array' } }, ['rooms', 'items']) }, ['design']), 'design.save', true],
  ['export_excel', 'Simpan data ke file .xlsx. report: stok, log, atau quotation (isi number).', obj({ report: { enum: ['stok', 'log', 'quotation'] }, number: S, out: S }, ['report']), null],
  ['buka_web', 'Alamat web VoltCraft (tabel, dashboard, quotation, denah 2D/3D).', obj(), null],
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

async function run(name, args) {
  const tool = TOOLS.find(t => t[0] === name);
  if (!tool) throw new Error('Tool tidak dikenal: ' + name);
  const { rpc, url, mode } = await backend();
  const call = (action, p) => rpc(action, { ...p, _via: 'chat' });
  if (name === 'buka_web') return { url, mode, catatan: mode === 'lokal' ? 'Data lokal di ~/.voltcraft/db (belum tersambung Supabase).' : 'Tersambung Supabase.' };
  if (name === 'lihat_quotation') return args.number ? call('quote.get', args) : call('quote.list', args);
  if (name === 'lihat_denah') return args.id ? call('design.get', args) : call('design.list', {});
  if (name === 'export_excel') {
    const rows = args.report === 'stok' ? await call('items.list', {})
      : args.report === 'log' ? await call('log.movements', { limit: 5000 })
      : (await call('quote.get', args)).lines;
    const out = await safePath(args.out || path.join(homedir(), 'Downloads', `voltcraft-${args.report}-${Date.now()}.xlsx`));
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
  if (method === 'initialize') return reply(id, { protocolVersion: params.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'voltcraft', version: '0.2.0' } });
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
