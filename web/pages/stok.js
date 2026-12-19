import { rpc } from '../core/api.js';
import { esc } from '../domain/format.js';
import { splitByWarehouse, sortSheets } from '../domain/stock.js';
import { columns } from '../domain/table.js';
import { ask } from '../components/form.js';
import { grid } from '../components/grid.js';
import { page } from '../components/page.js';
import { popup } from '../components/popup.js';

// ---- halaman ----
export async function stok() {
  const rows = await rpc('items.list');
  const whs = (await rpc('master.list', { entity: 'warehouses' })).map(w => w.code);
  // Grup, Brand, Vendor dipilih dari master; database lama tanpa master grup/brand: tetap bisa diketik
  const master = entity => rpc('master.list', { entity }).then(l => ['', ...l.map(x => x.name)], () => undefined);
  const [grp, brand, vendor] = await Promise.all(['groups', 'brands', 'vendors'].map(master));
  const options = Object.fromEntries(Object.entries({ grp, brand, vendor }).filter(([, v]) => v));
  const perWh = await Promise.all(whs.map(wh => rpc('items.list', { wh })));
  const split = splitByWarehouse(rows, whs, perWh);
  const item = (r = {}) => ask(r.sku ? 'Ubah barang' : 'Barang baru',
    [{ k: 'sku', section: 'Identitas', req: true, readonly: !!r.sku }, { k: 'uom' }, { k: 'name', req: true }, { k: 'brand' }, { k: 'vendor', rule: 'keep' }, { k: 'grp' }, { k: 'sub_grp' },
      { k: 'sell_price', section: 'Harga dan stok', rule: 'keep money' }, { k: 'cost', rule: 'keep money' }, { k: 'min_stock', rule: 'keep money' }].map(f => ({ ...f, value: r[f.k], ...(options[f.k] && { options: options[f.k] }) })),
    async data => { await rpc('master.save', { entity: 'items', data }); stok(); });
  const sheets = sortSheets(whs);
  let gudang = sheets.find(w => w === localStorage.getItem('vc_gudang')) || sheets[0]; // lembar yang sedang dibuka
  // barang baru hanya lewat baris bawah tabel; stok masuk lewat purchase order; log hanya untuk dibaca
  // keluar dan mutasi lewat form; masing-masing hanya meminta gudang yang relevan
  const move = type => {
    const out = type === 'keluar';
    ask(out ? 'Stok keluar' : 'Mutasi antar gudang', [
      { k: 'item', label: 'Barang', req: true, wide: true, options: ['', ...rows.map(r => `${r.sku} — ${r.name}`)] },
      { k: 'from', label: 'Dari gudang', req: true, options: whs, value: gudang },
      ...(out ? [] : [{ k: 'to', label: 'Ke gudang', req: true, options: ['', ...whs] }]),
      { k: 'qty', label: 'Jumlah', req: true, rule: 'pos', mode: 'decimal' },
      { k: 'ref', label: 'Dokumen', hint: 'Mis. nomor surat jalan' },
      { k: 'note', label: 'Catatan' },
    ], async ({ item, qty, ...v }) => {
      if (v.to && v.to === v.from) throw new Error('Gudang asal dan tujuan tidak boleh sama.');
      await rpc('stock.post', { ...v, type, sku: item.split(' — ')[0], qty: Number(qty) });
      await stok();
    }, { submit: out ? 'Catat keluar' : 'Pindahkan' });
  };
  const body = page('Stok', [['Stok keluar', () => move('keluar')], ['Mutasi', () => move('mutasi')], ['+ Gudang', () => ask('Gudang baru', [{ k: 'code', req: true }, { k: 'name', label: 'Nama gudang', req: true }], async data => { await rpc('master.save', { entity: 'warehouses', data }); stok(); })]]);
  const cols = columns('sku:SKU,name:Nama,grp:Grup,brand:Brand,vendor:Vendor,on_hand:Sisa,reserved:Dipesan,available:Tersedia,status:Status,sell_price:Harga jual:rp,butuh:Butuh aksesoris');
  body.innerHTML = '<div></div><div class="viewswitch" role="group" aria-label="Gudang" style="justify-content:flex-start"></div>';
  const [table, tabs] = body.children;
  const show = wh => {
    gudang = wh;
    localStorage.setItem('vc_gudang', wh);
    tabs.innerHTML = sheets.map(w => `<button data-wh="${esc(w)}" aria-pressed="${w === wh}">${esc(w)}</button>`).join('');
    for (const b of tabs.children) b.onclick = () => show(b.dataset.wh);
    grid(table, split.filter(r => r.gudang === wh || !r.gudang), cols, { name: 'stok-' + wh, onRow: item,
    edit: { options, fields: ['name', 'grp', 'brand', 'vendor', 'sell_price'], rules: { name: 'req', vendor: 'keep', sell_price: 'keep money' },
      save: async (r, k, v) => {
        await rpc('master.save', { entity: 'items', data: { sku: r.sku, [k]: v } });
        // lembar gudang lain ikut berubah
        for (const o of split) if (o.sku === r.sku) o[k] = k === 'sell_price' && v !== '' ? Number(v) : v;
      } },
    add: { options, rules: { on_hand: 'pos', sell_price: 'money' }, fields: ['sku', 'name', 'grp', 'brand', 'vendor', 'on_hand', 'sell_price'], required: ['sku', 'name'],
    save: async ({ on_hand, ...data }) => {
      // Sisa di baris baru = stok awal (sudah divalidasi oleh aturan 'pos')
      await rpc('master.save', { entity: 'items', data });
      if (on_hand) await rpc('stock.post', { type: 'masuk', sku: data.sku, qty: Number(on_hand), to: gudang, note: `stok awal (${gudang})` }).catch(e => popup('Barang tersimpan, tapi stok awal gagal: ' + e.message, { title: 'Gagal' }));
      await stok();
    } } });
  };
  show(gudang);
}
