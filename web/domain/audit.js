// Ringkasan "apa yang berubah" untuk satu baris log aktivitas.
export function describeChange(r) {
  const changed = Object.keys(r.after || r.before).filter(k => JSON.stringify(r.before?.[k]) !== JSON.stringify(r.after?.[k]));
  return changed.map(k => r.before && r.after ? `${k}: ${JSON.stringify(r.before[k])} → ${JSON.stringify(r.after[k])}` : k).join('; ').slice(0, 300);
}

// Baris log jadi kejadian timeline: warna, ikon, judul, rincian, siapa (subject = barang atau akun, untuk pilihan).
const STOCK = { masuk: ['ok', '↓', 'Stok masuk'], keluar: ['bad', '↑', 'Stok keluar'], mutasi: ['info', '⇄', 'Mutasi gudang'], koreksi: ['warn', '✎', 'Koreksi stok'], batal: ['mut', '↺', 'Pembatalan'] };
const ACTION = { insert: ['ok', '＋', 'Tambah'], update: ['info', '✎', 'Ubah'], delete: ['bad', '✕', 'Hapus'] };
const TABLES = { items: 'barang', vendors: 'vendor', customers: 'customer', members: 'anggota', warehouses: 'gudang', quotations: 'quotation', quotation_lines: 'baris quotation', payments: 'pembayaran', designs: 'denah', settings: 'pengaturan', item_relations: 'relasi barang' };

export function stockEvent(r) {
  const [tone, mark, title] = STOCK[r.type] || STOCK.batal;
  const where = r.from && r.to ? `${r.from} → ${r.to}` : r.to ? `ke ${r.to}` : `dari ${r.from}`;
  return { tone, mark, title: `${title} · ${r.sku}`, detail: [`${r.name}: ${Number(r.qty)} ${where}`, r.ref, r.note].filter(Boolean).join(' · '), subject: r.sku };
}
export function userEvent(r) {
  const [tone, mark, verb] = ACTION[r.action] || ACTION.update;
  return { tone, mark, title: `${verb} ${TABLES[r.tbl] || r.tbl} · ${r.row_key}`, detail: r.action === 'update' ? describeChange(r) : '', subject: r.actor };
}
