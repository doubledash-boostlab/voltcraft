// Laporan bentuk Excel: satu baris per barang, judul kolom Indonesia, urutan kolom tetap. Dipakai chat (export_excel).
// Kolom harga modal hanya muncul bila server mengirimnya (owner/admin).
const n = v => Number(v) || 0;

export const stockReport = (items, warehouses) => items.map(r => ({
  SKU: r.sku, Nama: r.name, Grup: r.grp || '', Brand: r.brand || '', Vendor: r.vendor || '', Satuan: r.uom || '',
  ...Object.fromEntries(warehouses.map(w => [`Gudang ${w}`, n(r.per_gudang?.[w])])),
  Sisa: n(r.on_hand), Dipesan: n(r.reserved), Tersedia: n(r.available), Minimum: n(r.min_stock), Status: r.status,
  'Harga jual': r.sell_price == null ? '' : n(r.sell_price), 'Nilai jual': r.sell_price == null ? '' : n(r.sell_price) * n(r.on_hand),
}));

export const orderReport = orders => orders.flatMap(o => o.lines.map(l => ({
  Nomor: o.number, Tanggal: o.date, Vendor: o.vendor, Gudang: o.warehouse, Status: o.status, SKU: l.sku, Nama: l.name, Jumlah: n(l.qty),
  ...('cost' in l ? { 'Harga beli': n(l.cost), Subtotal: n(l.cost) * n(l.qty) } : {}), Catatan: o.note || '',
})));

export const opnameReport = list => list.flatMap(o => o.lines.map(l => {
  const counted = l.counted == null ? '' : n(l.counted);
  return { Nomor: o.number, Tanggal: o.date, Gudang: o.warehouse, Status: o.status, SKU: l.sku, Nama: l.name,
    Sistem: n(l.system), Fisik: counted, Selisih: counted === '' ? '' : counted - n(l.system), Catatan: o.note || '' };
}));

// hitungan opname dikirim sebagian dari chat: gabungkan dengan yang sudah ada, karena server mengganti seluruh daftar
export function mergeCounts(current, incoming) {
  const map = new Map(current.map(l => [l.sku, l.counted]));
  for (const l of incoming) map.set(l.sku, l.counted);
  return [...map].map(([sku, counted]) => ({ sku, counted: counted ?? '' }));
}
