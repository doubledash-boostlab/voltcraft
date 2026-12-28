// Rumus analisa siap pakai: tiap rumus memeriksa data dan mengembalikan baris yang perlu ditindak.
// Tanpa layar, jadi dipakai web dan skill HP dengan hitungan yang sama.
import { stockReport, orderReport } from './reports.js';

const n = v => Number(v) || 0;
const day = v => String(v || '').slice(0, 10);
export const ago = (today, days) => new Date(Date.parse(today) - days * 864e5).toISOString().slice(0, 10);
const sold = q => ['deal', 'selesai'].includes(q.status);
const open = q => ['draft', 'disetujui', 'terkirim', 'hold'].includes(q.status);
const item = r => ({ SKU: r.sku, Nama: r.name, Tersedia: n(r.available), Minimum: n(r.min_stock) });
const quote = q => ({ Nomor: q.number, Tanggal: day(q.date), Customer: q.customer || '', Status: q.status, Nilai: n(q.total) });
const out = moves => {
  const undone = new Set(moves.map(m => m.reverses).filter(Boolean));
  return moves.filter(m => m.type === 'keluar' && !m.reverses && !undone.has(m.id));
};

// data: { items, quotes, orders, tasks, moves (90 hari), today: 'YYYY-MM-DD' }
export const CHECKS = [
  { id: 'habis', title: 'Stok habis atau menipis', formula: 'tersedia <= 0, atau tersedia < minimum', tip: 'Buat order ke vendor.',
    run: d => d.items.filter(r => r.status !== 'aman').map(item) },
  { id: 'pesanan', title: 'Dipesan melebihi stok', formula: 'sisa - dipesan < 0', tip: 'Order segera, atau beri tahu customer jadwalnya.',
    run: d => d.items.filter(r => n(r.available) < 0).map(r => ({ ...item(r), Sisa: n(r.on_hand), Dipesan: n(r.reserved) })) },
  { id: 'harga', title: 'Barang tanpa harga jual', formula: 'harga jual kosong', tip: 'Isi harga di halaman Stok.',
    run: d => d.items.filter(r => r.sell_price == null).map(item) },
  { id: 'rugi', title: 'Harga jual di bawah modal', formula: 'harga jual < modal (hanya terlihat owner/admin)', tip: 'Periksa harga jualnya.',
    run: d => d.items.filter(r => r.cost != null && r.sell_price != null && n(r.sell_price) < n(r.cost)).map(r => ({ ...item(r), Modal: n(r.cost), 'Harga jual': n(r.sell_price) })) },
  { id: 'diam', title: 'Barang diam 90 hari', formula: 'sisa > 0 dan tidak ada stok keluar 90 hari', tip: 'Tawarkan dalam paket, atau jangan order lagi.',
    run: d => { const moved = new Set(out(d.moves).map(m => m.sku)); return d.items.filter(r => n(r.on_hand) > 0 && !moved.has(r.sku)).map(r => ({ ...item(r), Sisa: n(r.on_hand), 'Nilai jual': n(r.on_hand) * n(r.sell_price) })); } },
  { id: 'menunggu', title: 'Quotation menunggu lebih dari 14 hari', formula: 'belum deal dan tanggal < hari ini - 14', tip: 'Follow up customer.',
    run: d => d.quotes.filter(q => open(q) && day(q.date) < ago(d.today, 14)).map(quote) },
  { id: 'basi', title: 'Quotation lewat masa berlaku', formula: 'belum deal dan berlaku sampai < hari ini', tip: 'Revisi dengan harga terbaru.',
    run: d => d.quotes.filter(q => open(q) && q.valid_until && day(q.valid_until) < d.today).map(q => ({ ...quote(q), 'Berlaku sampai': day(q.valid_until) })) },
  { id: 'piutang', title: 'Deal belum lunas', formula: 'deal atau selesai, dan dibayar < total', tip: 'Tagih pembayaran.',
    run: d => d.quotes.filter(q => sold(q) && n(q.paid) < n(q.total)).map(q => ({ ...quote(q), Dibayar: n(q.paid), Kurang: n(q.total) - n(q.paid) })) },
  { id: 'po', title: 'Order belum datang lebih dari 14 hari', formula: 'status dipesan dan tanggal < hari ini - 14', tip: 'Tanyakan ke vendor.',
    run: d => d.orders.filter(o => o.status === 'dipesan' && day(o.date) < ago(d.today, 14)).map(o => ({ Nomor: o.number, Tanggal: day(o.date), Vendor: o.vendor, Gudang: o.warehouse })) },
  { id: 'tugas', title: 'Tugas lewat tenggat', formula: 'belum selesai dan tenggat < hari ini', tip: 'Ganti tenggat atau bantu penanggung jawabnya.',
    run: d => d.tasks.filter(t => t.status !== 'done' && t.due && day(t.due) < d.today).map(t => ({ Tugas: t.title, Proyek: t.project || '', Tenggat: day(t.due), 'Penanggung jawab': t.assignee || '' })) },
];

// Saran penjualan dari riwayat sendiri: tren, barang laku, dan customer yang perlu dihubungi.
export function salesAdvice({ quotes, items, moves, today }) {
  const deals = quotes.filter(sold);
  const between = (from, to) => deals.filter(q => day(q.date) > from && day(q.date) <= to).reduce((t, q) => t + n(q.total), 0);
  const recent = between(ago(today, 90), today), before = between(ago(today, 180), ago(today, 90));

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.parse(today.slice(0, 7) + '-01'));
    d.setUTCMonth(d.getUTCMonth() - 5 + i);
    return d.toISOString().slice(0, 7);
  }).map(m => { const list = deals.filter(q => day(q.date).startsWith(m)); return { Bulan: m, 'Jumlah deal': list.length, Nilai: list.reduce((t, q) => t + n(q.total), 0) }; });

  const qty = new Map();
  for (const m of out(moves)) qty.set(m.sku, (qty.get(m.sku) || 0) + n(m.qty));
  const top = [...qty].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([sku, q]) => {
    const r = items.find(x => x.sku === sku) || {};
    return { SKU: sku, Nama: r.name || '', 'Keluar 90 hari': q, Tersedia: n(r.available), 'Perkiraan habis (hari)': q ? Math.max(0, Math.round(n(r.available) / (q / 90))) : '' };
  });

  const by = new Map();
  for (const q of deals) {
    const c = by.get(q.customer) || { Customer: q.customer || '(tanpa nama)', 'Jumlah deal': 0, Nilai: 0, Terakhir: '' };
    c['Jumlah deal'] += 1; c.Nilai += n(q.total);
    if (day(q.date) > c.Terakhir) c.Terakhir = day(q.date);
    by.set(q.customer, c);
  }
  const customers = [...by.values()].sort((a, b) => b.Nilai - a.Nilai);

  const actions = [];
  if (before && recent < before) actions.push(`Penjualan 90 hari terakhir turun ${Math.round(100 - 100 * recent / before)}% dibanding 90 hari sebelumnya: follow up quotation yang menunggu.`);
  if (before && recent >= before) actions.push(`Penjualan 90 hari terakhir naik ${Math.round(100 * recent / before - 100)}%: pastikan stok barang laku cukup.`);
  for (const t of top.filter(t => t['Perkiraan habis (hari)'] !== '' && t['Perkiraan habis (hari)'] < 30).slice(0, 3)) actions.push(`Order ${t.SKU} ${t.Nama}: dengan laju sekarang habis sekitar ${t['Perkiraan habis (hari)']} hari.`);
  for (const c of customers.filter(c => c.Terakhir < ago(today, 90)).slice(0, 3)) actions.push(`Hubungi lagi ${c.Customer}: terakhir deal ${c.Terakhir}.`);
  const waiting = quotes.filter(open);
  if (waiting.length) actions.push(`${waiting.length} quotation belum deal: dahulukan yang nilainya terbesar.`);
  return { actions, months, top, customers: customers.slice(0, 10) };
}

// Sheet untuk file Excel: temuan + saran, dan seluruh data. Sama di web dan di HP.
export function findingSheets(data) {
  const found = CHECKS.map(c => ({ ...c, rows: c.run(data) })), advice = salesAdvice(data);
  return [
    ['Ringkasan', found.map(f => ({ Pemeriksaan: f.title, Temuan: f.rows.length, Rumus: f.formula, Tindakan: f.tip }))],
    ...found.filter(f => f.rows.length).map(f => [f.title, f.rows]),
    ['Saran', advice.actions.map(a => ({ Saran: a }))],
    ['Penjualan per bulan', advice.months], ['Barang laku', advice.top], ['Customer teratas', advice.customers],
  ];
}
export const dataSheets = data => [
  ['Stok', stockReport(data.items, data.warehouses)], ['Quotation', data.quotes], ['Order', orderReport(data.orders)], ['Tugas', data.tasks], ['Pergerakan 90 hari', data.moves],
];
