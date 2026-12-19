// Aturan stok per gudang.

// Satu baris per (barang, gudang): barang yang tersimpan di situ, plus barang yang belum ada di gudang mana pun.
// Status tetap status barang (total semua gudang). perWh[i] = daftar barang di gudang whs[i].
export function splitByWarehouse(rows, whs, perWh) {
  return rows.flatMap(({ per_gudang, ...total }) => {
    const here = whs.flatMap((wh, i) => {
      const r = perWh[i].find(x => x.sku === total.sku);
      return r && (Number(r.on_hand) || Number(r.reserved)) ? [{ ...total, gudang: wh, on_hand: r.on_hand, reserved: r.reserved, available: r.available }] : [];
    });
    return here.length ? here : [{ ...total, gudang: '' }];
  });
}

export const sortSheets = whs => [...whs].sort((a, b) => ['CABANG', 'UTAMA'].indexOf(b) - ['CABANG', 'UTAMA'].indexOf(a));

// Jumlah unit, jumlah SKU, dan nilai jual tiap gudang.
export const warehouseTotals = (whs, items) => whs.map(w => ({ ...w,
    unit: items.reduce((t, r) => t + Number(r.per_gudang?.[w.code] || 0), 0),
    sku: items.filter(r => Number(r.per_gudang?.[w.code]) > 0).length,
    nilai: items.reduce((t, r) => t + Number(r.per_gudang?.[w.code] || 0) * Number(r.sell_price || 0), 0) }));
