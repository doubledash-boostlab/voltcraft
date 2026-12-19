// Aturan isian quotation.
export const parseLines = text => String(text || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => {
  const [sku, qty, room, price] = s.split(',').map(x => x.trim());
  return { sku, qty: Number(qty), room, price: price ? Number(price) : undefined };
});
export const formatLines = lines => lines.map(l => [l.sku, l.qty, l.room || '', l.price || ''].join(', ')).join('\n');

// Lantai yang punya barang di denah, dan baris quotation-nya (floor kosong = semua lantai).
export const designFloors = data => [...new Set((data?.items || []).filter(i => i.sku).map(i => i.floor || 1))].sort((a, b) => a - b);
export function designLines(data, floor) {
  const many = designFloors(data).length > 1, by = {};
  for (const i of [...(data?.items || [])].sort((a, b) => (a.floor || 1) - (b.floor || 1))) {
    const f = i.floor || 1;
    if (!i.sku || (floor && f !== floor)) continue;
    const room = [many && `Lantai ${f}`, i.room].filter(Boolean).join(' - ').replace(/[,\n]/g, ' ');
    (by[i.sku + '|' + room] ??= { sku: i.sku, room, qty: 0 }).qty++;
  }
  return Object.values(by);
}

// Status yang masih harus dilewati sampai barang keluar.
export function releaseSteps(status) {
  const flow = ['draft', 'disetujui', 'terkirim', 'deal', 'selesai'], at = flow.indexOf(status);
  return at < 0 ? [] : flow.slice(at + 1);
}

// Aksesoris wajib (mis. driver) yang belum ada di daftar.
export function missingAccessories(lines, items) {
  const need = {};
  for (const l of lines) for (const sku of items.find(i => i.sku === l.sku)?.butuh || []) need[sku] = (need[sku] || 0) + l.qty;
  for (const l of lines) if (need[l.sku]) need[l.sku] -= l.qty;
  return Object.entries(need).filter(([, qty]) => qty > 0).map(([sku, qty]) => ({ sku, qty, room: 'Aksesoris' }));
}

// Nama, harga, total, dan stok tiap baris. Stok dibandingkan dengan jumlah barang itu di semua baris.
export function lineInfo(lines, items) {
  const by = new Map(items.map(i => [String(i.sku).toLowerCase(), i]));
  const want = {};
  for (const l of lines) want[String(l.sku).toLowerCase()] = (want[String(l.sku).toLowerCase()] || 0) + (Number(l.qty) || 0);
  return lines.map(l => {
    const key = String(l.sku).toLowerCase(), it = by.get(key), price = l.price ?? it?.sell_price;
    if (!it) return { ...l, name: l.sku && items.length ? 'SKU tidak ada' : '', total: null, stock: '', short: !!(l.sku && items.length) };
    const have = Number(it.available), short = want[key] > have;
    return { ...l, name: it.name, sell_price: it.sell_price, total: price == null ? null : (Number(l.qty) || 0) * Number(price), short, stock: short ? `kurang ${want[key] - have} (ada ${have})` : `aman (ada ${have})` };
  });
}
