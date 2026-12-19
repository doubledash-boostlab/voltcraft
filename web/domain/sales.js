// Penjualan per tahun (tanggal quotation). Stok selalu kondisi saat ini, jadi tidak ikut disaring.
// disetujui dan terkirim masih tahap draft: belum deal
export const QUOTE_GROUPS = { draft: ['draft', 'disetujui', 'terkirim'], deal: ['deal'], hold: ['hold'], selesai: ['selesai'], batal: ['batal'] };

// profit bersih (sesudah fee) hanya ada untuk owner/admin dan bila harga modal lengkap
const profitOf = list => list.some(q => q.net_profit != null) ? { profit: list.reduce((t, q) => t + Number(q.net_profit || 0), 0) } : {};

export function yearlySales(quotes, year) {
  const yearly = quotes.filter(q => String(q.date).startsWith(`${year}-`));
  const perStatus = Object.entries(QUOTE_GROUPS).map(([status, has]) => { const list = yearly.filter(q => has.includes(q.status)); return { status, jumlah: list.length, nilai: list.reduce((t, q) => t + Number(q.total), 0), ...profitOf(list) }; });
  const piutang = yearly.filter(q => ['deal', 'selesai'].includes(q.status)).reduce((t, q) => t + Number(q.total) - Number(q.paid), 0);
  const jual = yearly.filter(q => ['deal', 'selesai'].includes(q.status));
  return { perStatus, piutang, omset: jual.reduce((t, q) => t + Number(q.subtotal || 0) - Number(q.discount || 0), 0), ...profitOf(jual) };
}

export function yearOptions(quotes, now) {
  const dates = quotes.map(q => Number(String(q.date).slice(0, 4)));
  const first = Math.min(2026, now, ...dates), last = Math.max(now + 2, ...dates);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}
