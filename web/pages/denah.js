import { rpc } from '../core/api.js';
import { esc, fmt, rp } from '../domain/format.js';
import { missingAccessories } from '../domain/quotation.js';
import { cleanDesign } from '../domain/design.js';
import { columns } from '../domain/table.js';
import { ask } from '../components/form.js';
import { page } from '../components/page.js';
import { browse } from '../components/browse.js';
import { popup } from '../components/popup.js';
import { FILE_ICONS } from '../components/explorer.js';
import { editor } from '../editor/denah.js';
import { quoteForm } from './quotation.js';

// ---- denah ----
export async function denah(id) {
  if (!id) {
    const rows = await rpc('design.list');
    return browse(page('Denah', [['+ Denah baru', () => ask('Denah baru', [{ k: 'name', label: 'Nama denah', req: true }, { k: 'customer', label: 'Customer', wide: true }], async v => {
      const r = await rpc('design.save', { ...v, design: { rooms: [], items: [] } }); location.hash = '#/denah/' + r.id;
    }), true]]), rows, columns('name:Nama,customer:Customer,rev:Rev,updated_by:Diubah oleh'), { name: 'denah', onRow: r => (location.hash = '#/denah/' + r.id),
      edit: { fields: ['name', 'customer'], rules: { name: 'req', customer: 'keep' }, save: async (r, k, v) => {
        const d = await rpc('design.get', { id: r.id });
        r.rev = (await rpc('design.save', { id: r.id, rev: d.rev, design: d.data, [k]: v })).rev;
      } }, add: { fields: ['name', 'customer'], required: ['name'], unique: false,
      save: async v => { const r = await rpc('design.save', { ...v, design: { rooms: [], items: [] } }); location.hash = '#/denah/' + r.id; } } },
      { icon: FILE_ICONS.denah, tile: r => ({ name: r.name, sub: r.customer || '–', tip: `Rev ${r.rev}\nDiubah oleh ${r.updated_by || '–'}`, open: () => (location.hash = '#/denah/' + r.id) }) });
  }
  const d = await rpc('design.get', { id: Number(id) });
  const items = await rpc('items.list');
  d.data = cleanDesign(d.data);
  await editor({
    el: page(`Denah: ${d.name}`), design: d, items, esc, rp, fmt, ask,
    check: lines => rpc('quote.check', { lines }),
    save: async () => { d.rev = (await rpc('design.save', { id: d.id, rev: d.rev, design: d.data })).rev; },
    quote: async lines => {
      // tawarkan aksesoris wajib (mis. driver) yang belum ada di denah
      const add = missingAccessories(lines, items);
      const yes = add.length && await popup('Tambahkan aksesoris wajib?\n' + add.map(a => `${a.qty} x ${a.sku}`).join('\n'), { ask: true });
      quoteForm({ customer: d.customer, project: d.name, design_id: d.id }, yes ? [...lines, ...add] : lines, undefined, { plan: true });
    },
  });
}
