// Penjualan per tahun (tanggal quotation). Stok selalu kondisi saat ini, jadi tidak ikut disaring.
export const QUOTE_STATUS = ['draft', 'disetujui', 'terkirim', 'deal', 'selesai', 'hold'];

export function yearlySales(quotes, year) {
  const yearly = quotes.filter(q => String(q.date).startsWith(`${year}-`));
  const perStatus = QUOTE_STATUS.map(status => { const list = yearly.filter(q => q.status === status); return { status, jumlah: list.length, nilai: list.reduce((t, q) => t + Number(q.total), 0) }; });
  const piutang = yearly.filter(q => ['deal', 'selesai'].includes(q.status)).reduce((t, q) => t + Number(q.total) - Number(q.paid), 0);
  return { perStatus, piutang };
}

export function yearOptions(quotes, now) {
  const dates = quotes.map(q => Number(String(q.date).slice(0, 4)));
  const first = Math.min(2026, now, ...dates), last = Math.max(now + 2, ...dates);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}
