// Kesiapan stok satu quotation: kurang berapa, ambil dari gudang lain (mutasi) atau order, lalu keluarkan barang.
import { rpc } from '../core/api.js';
import { esc, fmt } from '../domain/format.js';
import { ask } from '../components/form.js';
import { popup } from '../components/popup.js';
import { releaseSteps } from '../domain/quotation.js';

const shortages = need => need.lines.filter(l => l.short > 0);

// Deal dan selesai: pilih gudang pengeluaran dulu, terlihat cukup atau tidaknya.
// 'langsung' = dari status sekarang sampai barang keluar (hanya owner, karena termasuk menyetujui).
export async function releaseForm(need, status, done) {
  const codes = (await rpc('master.list', { entity: 'warehouses' })).map(w => w.code);
  const out = status !== 'deal'; // selesai atau langsung: stok dipotong
  const summary = async v => need.lines.map(l => {
    const have = Number(l.per_wh[v.wh] ?? 0);
    return `${have >= l.need ? '✓' : '✗'} ${l.sku}: butuh ${fmt(l.need)}, ada ${fmt(have)}`;
  }).join('\n');
  ask(out ? `Keluarkan barang ${need.number}` : `Deal ${need.number}`,
    [{ k: 'wh', label: out ? 'Ambil barang dari gudang (stok langsung dipotong)' : 'Gudang pesanan', options: codes, value: need.warehouse, wide: true }],
    async v => {
      let steps = [status];
      if (status === 'langsung') {
        // dicek dulu semuanya, supaya status tidak berhenti di tengah jalan
        const short = need.lines.filter(l => Number(l.per_wh[v.wh] ?? 0) < l.need).map(l => l.sku);
        if (short.length) throw new Error(`Stok gudang ${v.wh} kurang: ${short.join(', ')}. Pilih gudang lain, mutasi, atau order dulu.`);
        steps = releaseSteps(need.status);
      }
      let r;
      for (const step of steps) r = await rpc('quote.status', { number: need.number, status: step, wh: v.wh });
      if (!out && r.stok_kurang.length) await popup('Status deal. Perlu mutasi atau order:\n' + r.stok_kurang.join('\n'));
      done();
    }, { submit: out ? 'Keluarkan barang' : 'Deal', preview: summary });
}

const moveForm = (need, done) => {
  const sources = Object.keys(need.lines[0].per_wh).filter(code => code !== need.warehouse);
  if (!sources.length) return popup('Belum ada gudang lain.');
  ask(`Mutasi ke gudang ${need.warehouse}`, [{ k: 'from', label: 'Ambil dari gudang', options: sources, value: sources[0], wide: true }], async v => {
    const moves = shortages(need).map(l => ({ sku: l.sku, qty: Math.min(l.short, Math.max(0, Number(l.per_wh[v.from] ?? 0))) })).filter(m => m.qty > 0);
    if (!moves.length) throw new Error(`Gudang ${v.from} tidak punya barang yang kurang.`);
    for (const m of moves) await rpc('stock.post', { type: 'mutasi', ...m, from: v.from, to: need.warehouse, ref: need.number, note: 'mutasi untuk quotation' });
    done();
  }, { submit: 'Mutasi', preview: async v => shortages(need).map(l => `${l.sku}: kurang ${fmt(l.short)}, di ${v.from} ada ${fmt(l.per_wh[v.from] ?? 0)}`).join('\n') });
};

// satu draft PO per vendor, hanya sisa yang belum di-order
async function order(need, done) {
  const lines = shortages(need).map(l => ({ ...l, qty: l.short - l.on_order })).filter(l => l.qty > 0);
  if (!lines.length) return popup('Semua kekurangan sudah di-order.');
  const none = lines.filter(l => !l.vendor).map(l => l.sku);
  if (none.length) return popup('Isi vendor dulu di menu Stok untuk: ' + none.join(', '));
  const vendors = [...new Set(lines.map(l => l.vendor))];
  if (!await popup(`Buat draft PO ke ${vendors.join(', ')}?\n` + lines.map(l => `${fmt(l.qty)} x ${l.sku}`).join('\n'), { ask: true })) return;
  for (const vendor of vendors) await rpc('po.save', { vendor, warehouse: need.warehouse, quotation: need.number, note: `Untuk ${need.number}`,
    lines: lines.filter(l => l.vendor === vendor).map(l => ({ sku: l.sku, qty: l.qty })) });
  done();
}

// ringkasan di bawah form quotation: uang, tabel barang yang kurang (dan gudang mana yang punya), lalu catatan lain
export async function quoteSummary({ money, notes, lines, wh, codes, stockOf }) {
  const all = [wh, ...codes.filter(c => c !== wh)];
  const stock = await Promise.all(all.map(async c => new Map((await stockOf(c)).map(i => [i.sku.toLowerCase(), i]))));
  const want = new Map();
  for (const l of lines) want.set(l.sku.toLowerCase(), (want.get(l.sku.toLowerCase()) || 0) + Number(l.qty));
  const short = [...want].map(([key, need]) => ({ need, item: stock[0].get(key), have: stock.map(s => Number(s.get(key)?.available ?? 0)) }))
    .filter(r => r.item && r.need > r.have[0]);
  const box = document.createElement('div');
  box.innerHTML = `<p>${money.map(([label, value]) => `<span>${esc(label)} <b>${esc(value)}</b></span>`).join('')}</p>`
    + (short.length ? `<p class="bad">${short.length} barang kurang di gudang ${esc(wh)}</p><div class="linescroll"><table><thead><tr><th>SKU</th><th>Nama barang</th><th>Butuh</th><th>Kurang</th>${all.map(c => `<th>Ada di ${esc(c)}</th>`).join('')}</tr></thead><tbody>
      ${short.map(r => `<tr><td>${esc(r.item.sku)}</td><td>${esc(r.item.name)}</td><td>${fmt(r.need)}</td><td class="bad">${fmt(r.need - r.have[0])}</td>${r.have.map(h => `<td>${fmt(h)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '')
    + (notes.length ? `<ul>${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '');
  return box;
}

export function stockPanel(box, need, done) {
  const codes = need.lines.length ? Object.keys(need.lines[0].per_wh).sort() : [];
  const open = !['selesai', 'batal'].includes(need.status);
  const kurang = open && shortages(need).length;
  if (!open && !need.orders.length) return box.remove(); // sudah keluar dan tanpa PO: tidak ada yang perlu ditampilkan
  box.innerHTML = `<h2>Stok untuk proyek ini</h2>
    ${open ? `<p>Gudang pengeluaran <b>${esc(need.warehouse)}</b> · <b class="${need.ready ? 'aman' : 'habis'}">${need.ready ? 'Stok cukup' : 'Stok kurang'}</b></p>
    <div class="linescroll"><table><thead><tr><th>SKU</th><th>Barang</th><th>Butuh</th>${codes.map(c => `<th>${esc(c)}</th>`).join('')}<th>Kurang</th><th>Di-order</th></tr></thead><tbody>
    ${need.lines.map(l => `<tr><td>${esc(l.sku)}</td><td>${esc(l.name)}</td><td>${fmt(l.need)}</td>${codes.map(c => `<td>${fmt(l.per_wh[c])}</td>`).join('')}<td class="${l.short > 0 ? 'bad' : ''}">${l.short > 0 ? fmt(l.short) : '–'}</td><td>${l.on_order ? fmt(l.on_order) : '–'}</td></tr>`).join('')}
    </tbody></table></div>` : ''}
    ${kurang ? '<div class="bar"><button data-need="move">Mutasi kekurangan</button><button data-need="order">Order kekurangan</button></div>' : ''}
    ${need.orders.length ? `<p>Purchase order proyek ini: ${need.orders.map(o => `<a href="#/po/${Number(o.id)}">${esc(o.number)}</a> (${esc(o.vendor)}, ${esc(o.status)})`).join(' · ')}</p>` : ''}`;
  box.onclick = e => {
    const what = e.target.dataset.need;
    if (what) Promise.resolve((what === 'move' ? moveForm : order)(need, done)).catch(x => popup(x.message, { title: 'Gagal' }));
  };
}
