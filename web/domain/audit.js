// Nilai satu kolom sebagai baris-baris yang bisa dibaca (checklist pakai ✓/○, isi lain "kunci: nilai").
const one = v => v && typeof v === 'object'
  ? 't' in v ? `${v.done ? '✓' : '○'} ${v.t}` : Object.entries(v).map(([k, x]) => `${k}: ${x !== null && typeof x === 'object' ? JSON.stringify(x) : x ?? '–'}`).join(', ')
  : String(v);
const readable = v => v == null || v === '' || (Array.isArray(v) && !v.length) ? ['–'] : (Array.isArray(v) ? v : [v]).map(one);

// Kolom yang berubah (tambah/hapus: semua kolom yang terisi). Cap waktu sudah ada di timeline, jadi dilewati.
export const changes = r => Object.keys(r.after || r.before || {})
  .filter(k => !['updated_at', 'updated_by'].includes(k) && JSON.stringify(r.before?.[k]) !== JSON.stringify(r.after?.[k]))
  .map(field => ({ field, before: readable(r.before?.[field]), after: readable(r.after?.[field]) }));

// Ringkasan satu baris untuk judul rincian dan export Excel.
export const describeChange = r => changes(r).map(c => c.before.length > 1 || c.after.length > 1 || typeof (r.after || r.before)[c.field] === 'object' && r.after?.[c.field] !== null
  ? `${c.field} diubah` : r.before && r.after ? `${c.field}: ${c.before[0]} → ${c.after[0]}` : c.field).join('; ').slice(0, 300);

// Baris log jadi kejadian timeline: warna, ikon, judul, rincian, siapa (subject = barang atau akun, untuk pilihan).
const STOCK = { masuk: ['ok', '↓', 'Stok masuk'], keluar: ['bad', '↑', 'Stok keluar'], mutasi: ['info', '⇄', 'Mutasi gudang'], koreksi: ['warn', '✎', 'Koreksi stok'], batal: ['mut', '↺', 'Pembatalan'] };
const ACTION = { insert: ['ok', '＋', 'Tambah'], update: ['info', '✎', 'Ubah'], delete: ['bad', '✕', 'Hapus'] };
const TABLES = { items: 'barang', vendors: 'vendor', customers: 'customer', members: 'anggota', warehouses: 'gudang', quotations: 'quotation', quotation_lines: 'baris quotation', payments: 'pembayaran', designs: 'denah', settings: 'pengaturan', item_relations: 'relasi barang', tasks: 'tugas', purchase_orders: 'purchase order', opnames: 'stok opname', item_groups: 'grup', brands: 'brand' };

export function stockEvent(r) {
  const [tone, mark, title] = STOCK[r.type] || STOCK.batal;
  const where = r.from && r.to ? `${r.from} → ${r.to}` : r.to ? `ke ${r.to}` : `dari ${r.from}`;
  const fields = [['Barang', `${r.sku} - ${r.name}`], ['Jenis', title], ['Jumlah', Number(r.qty)], ['Dari gudang', r.from], ['Ke gudang', r.to], ['Referensi', r.ref], ['Catatan', r.note]]
    .map(([k, v]) => [k, v ?? '–']);
  return { tone, mark, title: `${title} · ${r.sku}`, fields, raw: r, detail: [`${r.name}: ${Number(r.qty)} ${where}`, r.ref, r.note].filter(Boolean).join(' · '), subject: r.sku };
}
export function userEvent(r) {
  const [tone, mark, verb] = ACTION[r.action] || ACTION.update;
  return { tone, mark, title: `${verb} ${TABLES[r.tbl] || r.tbl} · ${r.row_key}`, detail: r.action === 'update' ? describeChange(r) : '', changes: changes(r), raw: { before: r.before, after: r.after }, subject: r.actor };
}
