import { releaseSteps } from '../domain/quotation.js';
import { COLS, progress } from '../domain/tasks.js';
import { cleanDesign } from '../domain/design.js';
import { rpc } from '../core/api.js';
import { esc, fmt, rp } from '../domain/format.js';
import { parseLines, formatLines } from '../domain/quotation.js';
import { columns } from '../domain/table.js';
import { lineTable } from '../components/line-table.js';
import { releaseForm, stockPanel, quoteSummary } from './quote-stock.js';
import { validate } from '../domain/validate.js';
import { ask } from '../components/form.js';
import { page } from '../components/page.js';
import { older, sizeOf } from '../components/older.js';
import { browse } from '../components/browse.js';
import { popup } from '../components/popup.js';
import { download, downloadCsv } from '../components/download.js';
import { FILE_ICONS } from '../components/explorer.js';

// nama anggota Team; undefined kalau tidak bisa dibaca (isian tetap bisa diketik)
const teamNames = () => rpc('master.list', { entity: 'members' }).then(l => l.filter(m => m.active !== false).map(m => m.name || m.email), () => undefined);

// plan: alur dari denah (ada pilihan denah dan lantai). Tanpa plan: isi barang langsung.
export async function quoteForm(q = {}, lines = [], done = r => (location.hash = '#/quotation/' + r.number), { plan = !!q.design_id } = {}) {
  // fee dan profit bersih hanya untuk owner/admin, dan tidak ikut tercetak
  const inside = ['owner', 'admin'].includes((await rpc('me')).role);
  // PIC dipilih dari Team; nama lama di luar daftar tetap ada. Daftar tidak terbaca: bisa diketik.
  const team = await teamNames();
  const pic = (k, label, extra = {}) => ({ k, label, value: q[k] || '', ...(team && { options: [...new Set(['', ...team, q[k] || ''])] }), ...extra });
  const whs = (await rpc('master.list', { entity: 'warehouses' })).map(w => w.code);
  const stockOf = wh => rpc('items.list', wh ? { wh } : {});
  let designId = q.design_id;
  const designs = plan ? await rpc('design.list').catch(() => []) : [];
  if (plan && !designs.length) return popup('Belum ada denah. Buat di menu Proyek > Denah 2D/3D, atau pakai Quotation langsung.');
  const source = { designs, id: designId,
    load: async id => cleanDesign((await rpc('design.get', { id })).data),
    pick: d => {
      designId = d?.id;
      // isi proyek dan customer dari denah kalau masih kosong
      const set = (name, value) => { const el = document.querySelector(`#dlg [name="${name}"]`); if (el && !el.value && value) { el.value = value; el.dispatchEvent(new Event('input', { bubbles: true })); } };
      if (d) { set('project', d.name); set('customer', d.customer); }
    } };
  const summary = async v => {
    const list = parseLines(v.lines || '').filter(l => l.sku && l.qty > 0);
    if (!list.length) return 'Isi daftar barang untuk melihat hitungan.';
    const c = await rpc('quote.check', { lines: list, wh: v.wh, discount_pct: Number(v.discount_pct || 0) });
    const num = k => Number(validate('money', v[k] || '').value) || 0, fee = num('fee_design') + num('fee_testcom');
    const money = [['Penjualan', rp(c.total - c.tax)], ...(!inside ? [] : c.hpp == null ? [['Profit bersih', 'belum bisa dihitung, isi harga modal di menu Stok']]
      : [['HPP', rp(c.hpp)], ['Fee', rp(fee)], ['Profit bersih', rp(c.gross_profit - fee)]])];
    // kekurangan stok tampil sebagai tabel; sisanya (mis. aksesoris) tetap sebagai catatan
    return quoteSummary({ money, notes: c.warnings.filter(w => !w.includes(': stok kurang ')), lines: list, wh: v.wh, codes: whs, stockOf });
  };
  ask(q.number ? 'Revisi ' + q.number : 'Quotation baru', [
    { k: 'customer', label: 'Customer', value: q.customer, req: true, readonly: !!q.number, wide: true }, { k: 'project', label: 'Proyek', value: q.project, wide: true }, ...(inside ? [] : [pic('designer', 'Designer')]),
    { k: 'discount_pct', label: 'Diskon (%)', rule: 'money pct', mode: 'decimal', value: q.discount_pct ?? 0 },
    { k: 'wh', label: 'Ambil barang dari gudang', options: whs, value: q.warehouse || (whs.includes('UTAMA') ? 'UTAMA' : whs[0]) },
    { k: 'lines', label: 'Daftar barang', req: true, mount: lineTable(stockOf, 'wh', plan ? source : undefined), value: formatLines(lines) },
    ...(inside ? [pic('designer', 'PIC desain (Designer)', { section: 'Tim dan fee (fee tidak dicetak ke customer)' }), { k: 'fee_design', label: 'Fee desain (Rp)', rule: 'money', mode: 'decimal', value: q.fee_design || '' },
      pic('testcom_by', 'PIC testcom'), { k: 'fee_testcom', label: 'Fee testcom (Rp)', rule: 'money', mode: 'decimal', value: q.fee_testcom || '' }] : [])],
    async v => done(await rpc('quote.save', { ...v, number: q.number, rev: q.rev, design_id: designId, discount_pct: Number(v.discount_pct || 0), lines: parseLines(v.lines || '') })),
    { preview: summary, wide: true });
}

export async function quotation(number) {
  if (!number) {
    const [rows, team] = await Promise.all([rpc('quote.list', { limit: sizeOf('quote') }), teamNames()]);
    const body = page('Quotation', [['+ Quotation langsung', () => quoteForm(), true], ['+ Quotation dari denah', () => quoteForm({}, [], undefined, { plan: true })]]);
    browse(body, rows,
      columns('number:Nomor,rev:Rev,date:Tanggal,customer:Customer,project:Proyek,designer:Designer,status:Status,total:Total:rp,paid:Dibayar:rp,net_profit:Profit bersih:rp'),
      { name: 'quotation', date: r => String(r.date).slice(0, 10), onRow: r => (location.hash = '#/quotation/' + r.number),
        add: { ...(team && { options: { designer: ['', ...team] } }), fields: ['customer', 'project', 'designer'], required: ['customer'], unique: false, save: async v => quoteForm(v) } },
      { icon: FILE_ICONS.quotation, date: r => String(r.date).slice(0, 10), tile: r => ({ name: r.number, sub: r.customer, tag: r.status, tip: `${r.project || '–'}\n${rp(r.total)}\nRev ${r.rev} · ${r.date}`, open: () => (location.hash = '#/quotation/' + r.number) }) });
    return older(body, 'quote', rows, () => quotation());
  }
  const [q, need, me] = await Promise.all([rpc('quote.get', { number }), rpc('quote.stock', { number }).catch(() => null), rpc('me')]), c = q.company;
  const next = { draft: 'disetujui', disetujui: 'terkirim', terkirim: 'deal', deal: 'selesai' }[q.status];
  const setStatus = async status => {
    if (need && ['deal', 'selesai'].includes(status)) return releaseForm(need, status, () => quotation(number));
    if (!await popup(status === 'hold' ? `Hold ${number}? Pesanan stoknya dilepas dulu.` : status === 'lanjut' ? `Lanjutkan ${number}?` : `Ubah ${number} menjadi ${status}?`, { ask: true })) return;
    const r = await rpc('quote.status', { number, status });
    if (r.stok_kurang.length) await popup('Status deal. Perlu pesan barang:\n' + r.stok_kurang.join('\n'));
    quotation(number);
  };
  const body = page('Quotation ' + number, [
    ['Cetak / PDF', () => print(), true],
    ...(next ? [[next === 'selesai' ? 'Keluarkan barang' : 'Tandai ' + next, () => setStatus(next)]] : []),
    // penjualan langsung: owner tidak perlu klik status satu per satu
    ...(need && me.role === 'owner' && releaseSteps(q.status).length > 1 ? [['Keluarkan barang langsung', () => releaseForm(need, 'langsung', () => quotation(number))]] : []),
    ...(['draft', 'disetujui', 'terkirim', 'deal'].includes(q.status) ? [['Hold', () => setStatus('hold')]] : []),
    ...(q.status === 'hold' ? [['Lanjutkan', () => setStatus('lanjut'), true]] : []),
    ...(['draft', 'disetujui', 'terkirim'].includes(q.status) ? [['Revisi', () => quoteForm(q, q.lines, () => quotation(number))]] : []),
    ...(['deal', 'selesai'].includes(q.status) ? [['+ Pembayaran', () => ask('Pembayaran', [{ k: 'amount', label: 'Jumlah', req: true, rule: 'pos', mode: 'decimal', hint: 'Rupiah', wide: true }, { k: 'date', label: 'Tanggal', type: 'date' }, { k: 'ref', label: 'Referensi' }], async v => { await rpc('payment.add', { ...v, number, amount: Number(v.amount) }); quotation(number); })]] : []),
    ...(!['selesai', 'batal'].includes(q.status) ? [['Batalkan', () => setStatus('batal')]] : []),
    ['Excel', () => download(number, q.lines)],
    ['CSV', () => downloadCsv(number, q.lines)],
  ]);
  // sudah mulai dikerjakan atau belum: tugas yang dibuat otomatis saat DEAL (label = nomor quotation)
  const work = (await rpc('task.list').catch(() => [])).find(t => t.tags === number);
  // Versi cetak untuk customer: tanpa HPP dan profit.
  const rooms = [...new Set(q.lines.map(l => l.room || ''))];
  body.innerHTML = `<p class="noprint">Status: <b>${esc(q.status)}</b> · Dibayar ${rp(q.paid)}${q.hpp != null ? ` · HPP ${rp(q.hpp)} · Profit kotor ${rp(q.gross_profit)}` : ''}</p>
  ${q.fee_design != null ? `<p class="noprint">Fee desain ${rp(q.fee_design)}${q.designer ? ` (${esc(q.designer)})` : ''} · Fee testcom ${rp(q.fee_testcom)}${q.testcom_by ? ` (${esc(q.testcom_by)})` : ''} · <b>Profit bersih ${q.net_profit != null ? rp(q.net_profit) : 'belum bisa dihitung, harga modal belum lengkap'}</b></p>` : ''}
  ${q.payments.length ? `<table class="noprint pays"><tr><th>Tanggal</th><th>Jumlah</th><th>Referensi</th><th>Akun</th><th>Alasan batal</th><th></th></tr>${q.payments.map(x =>
    `<tr><td>${esc(x.date)}</td><td class="num">${rp(x.amount)}</td><td>${esc(x.ref)}</td><td>${esc(x.actor)}</td><td>${esc(x.note)}</td><td>${x.reverses ? 'pembatal' : x.reversed ? 'dibatalkan' : `<button data-pay="${Number(x.id)}">Batalkan</button>`}</td></tr>`).join('')}</table>` : ''}
  ${work ? `<p class="noprint">Pekerjaan: <a href="#/proyek"><b>${work.status === 'todo' && !progress(work) ? 'Belum mulai' : COLS.find(c => c[0] === work.status)[1]}</b></a> · ${progress(work)}%</p>` : ''}
  <section class="noprint card need"></section>
  <article class="doc"><div class="head"><div><h1>${esc(c.company)}</h1>${esc(c.address)}<br>${esc(c.phone)}</div>
    <div><h1>QUOTATION</h1>No. ${esc(q.number)} · Rev ${q.rev}<br>Tanggal ${esc(q.date)}<br>Berlaku sampai ${esc(q.valid_until)}</div></div>
    <p><b>Kepada:</b> ${esc(q.customer)}<br>${esc(q.address)}<br>${q.project ? 'Proyek: ' + esc(q.project) : ''} ${q.designer ? ' · Designer: ' + esc(q.designer) : ''}</p>
    <table><thead><tr><th>SKU</th><th>Barang</th><th>Qty</th><th>Harga</th><th>Total</th></tr></thead><tbody>
    ${rooms.map(room => (room ? `<tr><th colspan="5">${esc(room)}</th></tr>` : '') + q.lines.filter(l => (l.room || '') === room).map(l =>
      `<tr><td>${esc(l.sku)}</td><td>${esc(l.name)}</td><td class="num">${fmt(l.qty)} ${esc(l.uom)}</td><td class="num">${rp(l.price)}</td><td class="num">${rp(l.total)}</td></tr>`).join('')).join('')}
    </tbody></table>
    <table class="sum"><tr><td>Subtotal</td><td class="num">${rp(q.subtotal)}</td></tr><tr><td>Diskon ${q.discount_pct}%</td><td class="num">${rp(q.discount)}</td></tr>
    <tr><td>Pajak ${q.tax_pct}%</td><td class="num">${rp(q.tax)}</td></tr><tr><th>TOTAL</th><th class="num">${rp(q.total)}</th></tr></table>
    <p>${esc(q.notes)}</p><p><b>Syarat:</b> ${esc(c.terms)}</p><br><br><p>Hormat kami,<br><br><br>(________________)</p></article>`;
  if (need) stockPanel(body.querySelector('.need'), need, () => quotation(number));
  else body.querySelector('.need').remove();
  body.onclick = e => {
    const id = Number(e.target.dataset.pay);
    if (id) ask('Batalkan pembayaran', [{ k: 'note', label: 'Alasan', req: true }], async v => { await rpc('payment.reverse', { id, note: v.note }); quotation(number); });
  };
}
