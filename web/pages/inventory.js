// Purchase order dan stok opname: daftar (grid atau tabel) + halaman rincian.
import { FILE_ICONS } from '../components/explorer.js';
import { t } from '../i18n.js';
const PO_STATUS = { draft: 'Draft', dipesan: 'Dipesan', diterima: 'Diterima', batal: 'Batal' };
const SO_STATUS = { draft: 'Draft', selesai: 'Selesai', batal: 'Batal' };

import { older, sizeOf } from '../components/older.js';
export function inventory({ rpc, page, grid, browse, col, ask, popup, rp, esc, $ }) {
  const load = async (action, p) => {
    try { return await rpc(action, p); }
    catch (e) {
      if (!/Aksi tidak dikenal/.test(e.message)) throw e;
      throw new Error('Database belum punya tabel Inventory. Jalankan supabase/setup.sql di SQL Editor Supabase, lalu muat ulang.');
    }
  };
  const warehouses = async () => (await rpc('master.list', { entity: 'warehouses' })).map(w => w.code);
  // vendor PO dipilih dari master Vendor, tidak diketik bebas
  const vendors = async () => (await rpc('master.list', { entity: 'vendors' })).map(v => v.name);

  async function po(id) {
    const list = await load('po.list', id ? {} : { limit: sizeOf('po') });
    if (id) return poDetail(list.find(x => x.id === Number(id)));
    const [codes, names] = await Promise.all([warehouses(), vendors()]), whList = [...codes].sort((a, b) => (b === 'UTAMA') - (a === 'UTAMA'));
    const body = page('Purchase order', [['+ Purchase order', async () => {
      const whs = await warehouses();
      ask('Purchase order baru', [{ k: 'vendor', req: true, options: ['', ...names], hint: 'Belum ada di daftar? Tambahkan di Master Data > Vendor' }, { k: 'warehouse', label: 'Gudang tujuan', options: whs, value: whs.includes('UTAMA') ? 'UTAMA' : whs[0] }, { k: 'note' }],
        async v => { const made = await rpc('po.save', v); location.hash = '#/po/' + made.id; }, { submit: 'Buat draft' });
    }, true]]);
    const cost = list.some(x => 'total' in x);
    browse(body, list.map(x => ({ ...x, items: x.lines.length, state: PO_STATUS[x.status] })),
      col(`number:Nomor,date:Tanggal,vendor:Vendor,quotation:Quotation,project:Proyek,warehouse:Gudang,items:Barang,${cost ? 'total:Total:rp,' : ''}state:Status,note:Catatan`),
      { name: 'po', date: r => r.date, onRow: r => (location.hash = '#/po/' + r.id),
        edit: { fields: ['vendor', 'warehouse', 'note'], when: r => r.status === 'draft', rules: { vendor: 'req' }, options: { vendor: names, warehouse: whList },
          save: (r, k, v) => rpc('po.save', { id: r.id, [k]: v }) },
        add: { fields: ['vendor', 'warehouse', 'note'], required: ['vendor'], options: { vendor: ['', ...names], warehouse: whList }, unique: false,
          save: async v => { const made = await rpc('po.save', v); location.hash = '#/po/' + made.id; } } },
      { icon: FILE_ICONS.po, date: r => r.date, tile: r => ({ name: r.number, sub: r.vendor, tag: r.status, tip: `${r.warehouse} · ${r.items} barang${'total' in r ? '\n' + rp(r.total) : ''}\n${r.date}`, open: () => (location.hash = '#/po/' + r.id) }) });
    older(body, 'po', list, () => po());
  }

  async function poDetail(o) {
    if (!o) return (location.hash = '#/po');
    const items = await rpc('items.list'), draft = o.status === 'draft', cost = o.lines.some(l => 'cost' in l) || items.some(i => 'cost' in i);
    let lines = o.lines.map(l => ({ ...l })), dirty = false;
    const status = async (to, question) => {
      if (!await popup(question, { ask: true })) return;
      await rpc('po.status', { id: o.id, status: to });
      await po(o.id);
    };
    const save = async () => {
      await rpc('po.save', { id: o.id, lines: lines.filter(l => l.sku).map(l => ({ sku: l.sku, qty: l.qty, cost: l.cost ?? '' })) });
      dirty = false;
    };
    const body = page(`${o.number} · ${o.vendor}`, [
      ['‹ Daftar PO', async () => { if (!dirty || await popup('Isian yang belum disimpan akan hilang.', { ask: true, title: 'Buang perubahan?' })) location.hash = '#/po'; }],
      ...(draft ? [['Simpan draft', async () => { await save(); await po(o.id); }],
        ['Pesan', async () => { await save(); await status('dipesan', `Tandai ${o.number} sudah dipesan? Baris barang tidak bisa diubah lagi.`); }, true]] : []),
      ...(o.status === 'dipesan' ? [['Terima barang', () => status('diterima', `Terima semua barang ${o.number}? Stok gudang ${o.warehouse} bertambah.`), true]] : []),
      ...(['draft', 'dipesan'].includes(o.status) ? [['Batalkan PO', () => status('batal', `Batalkan ${o.number}?`)]] : []),
    ]);
    const info = `<p class="docinfo">Status <b class="chip-status ${esc(o.status)}">${PO_STATUS[o.status]}</b> · Gudang ${esc(o.warehouse)} · Tanggal ${esc(o.date)}${o.note ? ' · ' + esc(o.note) : ''}${o.quotation ? ` · Untuk <a href="#/quotation/${esc(o.quotation)}">${esc(o.quotation)}</a> (${esc(o.project || o.customer)}, ${esc(o.quotation_status)})` : ''}</p>`;
    const total = () => lines.reduce((t, l) => t + Number(l.qty || 0) * Number(l.cost || 0), 0);
    const draw = () => {
      body.innerHTML = `${info}<div class="card"><table class="lines"><thead><tr><th>Barang</th><th class="num">Jumlah</th>${cost ? '<th class="num">Harga beli</th><th class="num">Subtotal</th>' : ''}${draft ? '<th></th>' : ''}</tr></thead>
        <tbody>${lines.map((l, i) => `<tr data-i="${i}"><td>${draft
          ? `<select data-f="sku" aria-label="Barang"><option value="">Pilih barang…</option>${items.map(it => `<option value="${esc(it.sku)}" ${it.sku === l.sku ? 'selected' : ''}>${esc(it.sku)} — ${esc(it.name)}</option>`).join('')}</select>`
          : `${esc(l.sku)} — ${esc(l.name)}`}</td>
          <td class="num">${draft ? `<input data-f="qty" type="number" min="0" step="any" value="${esc(l.qty)}" aria-label="Jumlah">` : esc(l.qty)}</td>
          ${cost ? `<td class="num">${draft ? `<input data-f="cost" type="number" min="0" step="any" value="${esc(l.cost)}" aria-label="Harga beli">` : rp(l.cost)}</td><td class="num sub">${rp(Number(l.qty || 0) * Number(l.cost || 0))}</td>` : ''}
          ${draft ? '<td><button type="button" data-del aria-label="Hapus baris">×</button></td>' : ''}</tr>`).join('') || `<tr><td colspan="5" class="empty">Belum ada barang.</td></tr>`}</tbody></table>
        ${draft ? '<button type="button" data-add>+ Barang</button>' : ''}${cost ? `<p class="total">Total <b>${rp(total())}</b></p>` : ''}</div>`;
      body.querySelector('[data-add]')?.addEventListener('click', () => { lines.push({ sku: '', qty: 1, cost: '' }); draw(); body.querySelector('tbody tr:last-child select').focus(); });
    };
    draw();
    body.onclick = e => { if ('del' in e.target.dataset) { lines.splice(Number(e.target.closest('tr').dataset.i), 1); dirty = true; draw(); } };
    body.oninput = e => {
      const f = e.target.dataset.f, tr = e.target.closest('tr');
      if (!f) return;
      const l = lines[Number(tr.dataset.i)];
      l[f] = e.target.value;
      dirty = true;
      if (f === 'sku') { l.cost = items.find(i => i.sku === l.sku)?.cost ?? ''; draw(); return; }
      if (cost) { tr.querySelector('.sub').textContent = rp(Number(l.qty || 0) * Number(l.cost || 0)); body.querySelector('.total b').textContent = rp(total()); }
    };
    guard(() => dirty);
  }

  async function opname(id) {
    const list = await load('opname.list', id ? {} : { limit: sizeOf('opname') });
    if (id) return opnameDetail(list.find(x => x.id === Number(id)));
    const codes = await warehouses(), whList = [...codes].sort((a, b) => (b === 'UTAMA') - (a === 'UTAMA'));
    const body = page('Stok opname', [['+ Stok opname', async () => {
      const whs = await warehouses();
      ask('Stok opname baru', [{ k: 'warehouse', label: 'Gudang yang dihitung', options: whs, value: whs.includes('UTAMA') ? 'UTAMA' : whs[0] }, { k: 'note' }],
        async v => { const made = await rpc('opname.save', v); location.hash = '#/opname/' + made.id; }, { submit: 'Mulai hitung' });
    }, true]]);
    browse(body, list.map(x => {
      const counted = x.lines.filter(l => l.counted != null);
      return { ...x, progress: `${counted.length} / ${x.lines.length}`, diff: counted.filter(l => Number(l.counted) !== Number(l.system)).length, state: SO_STATUS[x.status] };
    }), col('number:Nomor,date:Tanggal,warehouse:Gudang,progress:Dihitung,diff:Selisih,state:Status,note:Catatan'),
    { name: 'opname', date: r => r.date, onRow: r => (location.hash = '#/opname/' + r.id),
      edit: { fields: ['note'], when: r => r.status === 'draft', save: (r, k, v) => rpc('opname.save', { id: r.id, note: v }) },
      add: { fields: ['warehouse', 'note'], required: ['warehouse'], options: { warehouse: whList }, unique: false,
        save: async v => { const made = await rpc('opname.save', v); location.hash = '#/opname/' + made.id; } } },
    { icon: FILE_ICONS.opname, date: r => r.date, tile: r => ({ name: r.number, sub: t(`Gudang ${r.warehouse}`), tag: r.status, tip: `Dihitung ${r.progress}\nSelisih ${r.diff}\n${r.date}`, open: () => (location.hash = '#/opname/' + r.id) }) });
    older(body, 'opname', list, () => opname());
  }

  async function opnameDetail(o) {
    if (!o) return (location.hash = '#/opname');
    const draft = o.status === 'draft', lines = o.lines.map(l => ({ ...l }));
    let dirty = false;
    const save = async () => {
      await rpc('opname.save', { id: o.id, lines: lines.map(l => ({ sku: l.sku, counted: l.counted ?? '' })) });
      dirty = false;
    };
    const status = async (to, question) => {
      if (!await popup(question, { ask: true })) return;
      await rpc('opname.status', { id: o.id, status: to });
      await opname(o.id);
    };
    const differs = l => l.counted != null && l.counted !== '' && Number(l.counted) !== Number(l.system);
    const delta = l => l.counted == null || l.counted === '' ? '–' : (d => (d > 0 ? '+' : '') + d)(Number(l.counted) - Number(l.system));
    const body = page(`${o.number} · Gudang ${o.warehouse}`, [
      ['‹ Daftar opname', async () => { if (!dirty || await popup('Isian yang belum disimpan akan hilang.', { ask: true, title: 'Buang perubahan?' })) location.hash = '#/opname'; }],
      ...(draft ? [['Simpan draft', async () => { await save(); await opname(o.id); }],
        ['Selesaikan', async () => {
          await save();
          await status('selesai', `Selesaikan ${o.number}? ${lines.filter(differs).length} barang selisih akan dikoreksi di stok. Barang yang belum dihitung tidak diubah.`);
        }, true],
        ['Batalkan', () => status('batal', `Batalkan ${o.number}? Stok tidak diubah.`)]] : []),
    ]);
    body.innerHTML = `<p class="docinfo">Status <b class="chip-status ${esc(o.status)}">${SO_STATUS[o.status]}</b> · Tanggal ${esc(o.date)}${o.note ? ' · ' + esc(o.note) : ''}</p>
      <div class="card"><div class="bar"><input type="search" data-q placeholder="Cari SKU atau nama" aria-label="Cari"><span class="summary" aria-live="polite"></span></div>
      <table class="lines"><thead><tr><th>SKU</th><th>Barang</th><th class="num">Sistem</th><th class="num">Fisik</th><th class="num">Selisih</th></tr></thead>
      <tbody>${lines.map((l, i) => `<tr data-i="${i}" class="${differs(l) ? 'diff' : ''}"><td>${esc(l.sku)}</td><td>${esc(l.name)}</td><td class="num">${esc(l.system)}</td>
        <td class="num">${draft ? `<input type="number" min="0" step="any" value="${esc(l.counted)}" aria-label="Jumlah fisik ${esc(l.sku)}">` : esc(l.counted ?? '–')}</td><td class="num delta">${delta(l)}</td></tr>`).join('')}</tbody></table></div>`;
    const summary = () => (body.querySelector('.summary').textContent = `${lines.filter(l => l.counted != null && l.counted !== '').length} dari ${lines.length} dihitung · ${lines.filter(differs).length} selisih`);
    summary();
    body.onclick = null;
    body.oninput = e => {
      if ('q' in e.target.dataset) {
        const q = e.target.value.toLowerCase();
        for (const tr of body.querySelectorAll('tbody tr')) tr.hidden = !`${lines[tr.dataset.i].sku} ${lines[tr.dataset.i].name}`.toLowerCase().includes(q);
        return;
      }
      const tr = e.target.closest('tr'), l = lines[Number(tr.dataset.i)];
      l.counted = e.target.value === '' ? null : e.target.value;
      dirty = true;
      tr.querySelector('.delta').textContent = delta(l);
      tr.classList.toggle('diff', differs(l));
      summary();
    };
    // Enter pindah ke barang berikutnya
    body.onkeydown = e => {
      if (e.key !== 'Enter' || e.target.type !== 'number') return;
      e.preventDefault();
      const all = [...body.querySelectorAll('tbody tr:not([hidden]) input')];
      all[all.indexOf(e.target) + 1]?.focus();
    };
    guard(() => dirty);
  }

  // isian belum disimpan: tanya dulu sebelum pindah halaman
  function guard(isDirty) {
    const here = location.hash;
    const click = async e => {
      const link = e.target.closest('a[href^="#/"]');
      if (location.hash !== here) return removeEventListener('click', click, true);
      if (!link || !isDirty()) return;
      e.preventDefault();
      if (await popup('Isian yang belum disimpan akan hilang.', { ask: true, title: 'Buang perubahan?' })) { removeEventListener('click', click, true); location.hash = link.getAttribute('href'); }
    };
    removeEventListener('click', guard.last, true);
    addEventListener('click', (guard.last = click), true);
  }

  return { po, opname };
}
