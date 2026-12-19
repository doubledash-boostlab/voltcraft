import { rpc } from '../core/api.js';
import { day, lastWeek, serverRange } from '../domain/dates.js';
import { describeChange } from '../domain/audit.js';
import { columns } from '../domain/table.js';
import { ask } from '../components/form.js';
import { grid } from '../components/grid.js';
import { page } from '../components/page.js';

// kunci Symbol supaya tanggal bantu ini tidak ikut ter-export
const DAY = Symbol('day');

export async function log() {
  const load = async range => (await rpc('log.movements', { ...serverRange(range), limit: 5000 })).map(r => ({ ...r, ts: new Date(r.ts).toLocaleString('id-ID'), [DAY]: day(r.ts) }));
  const initial = lastWeek(), rows = await load(initial);
  grid(page('Log aktivitas'), rows, columns('id:No,ts:Waktu,type:Jenis,sku:SKU,name:Nama,from:Dari,to:Ke,qty:Jumlah,ref:Dokumen,note:Catatan,actor:Akun,via:Lewat,reverses:Membatalkan'),
    { name: 'log-stok', date: r => r[DAY], initial, fetch: load, onRow: r => r.type !== 'batal' && ask(`Batalkan transaksi ${r.id}?`, [{ k: 'note', label: 'Alasan', req: true }], async v => { await rpc('stock.reverse', { id: r.id, note: v.note }); log(); }) });
}

export async function audit() {
  const load = async range => (await rpc('log.audit', { ...serverRange(range), limit: 2000 })).map(r => {
    return { ...r, ts: new Date(r.ts).toLocaleString('id-ID'), [DAY]: day(r.ts), detail: describeChange(r) };
  });
  const initial = lastWeek();
  grid(page('Log aktivitas'), await load(initial), columns('ts:Waktu,actor:Akun,via:Lewat,tbl:Data,action:Aksi,row_key:Kunci,detail:Perubahan'), { name: 'audit', date: r => r[DAY], initial, fetch: load });
}
