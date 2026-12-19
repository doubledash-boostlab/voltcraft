// Data contoh untuk mencoba aplikasi.
import { rpc } from '../core/api.js';
import { reload } from '../core/dom.js';
import { popup } from '../components/popup.js';

export async function muatContoh() {
  if (!await popup('Isi database dengan barang, denah, dan quotation CONTOH (harga karangan)?', { ask: true })) return;
  const x = await (await fetch('contoh.json')).json();
  await rpc('import.items', { rows: x.rows, relations: x.relations, commit: true });
  await rpc('design.save', { name: x.design.name, customer: x.design.customer, design: x.design.data });
  await rpc('quote.save', x.quotation);
  // gudang kedua contoh, supaya mutasi dan peta gudang terlihat
  await rpc('master.save', { entity: 'warehouses', data: { code: 'CABANG', name: 'Gudang Cabang' } });
  for (const r of x.rows.slice(0, 4)) if (r.stock >= 4) await rpc('stock.post', { type: 'mutasi', sku: r.sku, qty: Math.floor(r.stock / 3), from: 'UTAMA', to: 'CABANG', note: 'contoh' });
  for (const task of x.tasks) await rpc('task.save', task);
  reload();
}
