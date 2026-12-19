import { xlsx } from './xlsx.js';
import { editor } from './denah.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = v => typeof v === 'number' ? v.toLocaleString('id-ID') : v;
const rp = v => v == null ? '–' : 'Rp ' + Number(v).toLocaleString('id-ID');
const main = $('#main'), dlg = $('#dlg'), cfg = window.VOLTCRAFT;

// ---- koneksi ----
// token dari link ?k= disimpan per origin (termasuk port), lalu dihapus dari alamat
const linkKey = new URLSearchParams(location.search).get('k');
if (linkKey) { localStorage.setItem('vc_key', linkKey); history.replaceState(null, '', location.pathname + location.hash); }
let token = sessionStorage.getItem('rc_token');
async function rpc(action, p = {}) {
  if (cfg.mode === 'local') {
    const res = await fetch('/rpc', { method: 'POST', headers: { 'content-type': 'application/json', 'x-voltcraft': '1', 'x-voltcraft-token': localStorage.getItem('vc_key') || '' }, body: JSON.stringify({ action, p }) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error);
    return j.data;
  }
  const res = await fetch(cfg.url + '/rest/v1/rpc/rc', { method: 'POST', headers: { apikey: cfg.anonKey, authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ action, p }) });
  const j = await res.json();
  if (res.status === 401) { login(); throw new Error('Silakan login'); }
  if (!res.ok) throw new Error(j.message);
  return j;
}
function login() {
  ask('Login', [{ k: 'email', type: 'email' }, { k: 'password', type: 'password' }], async v => {
    const res = await fetch(cfg.url + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: cfg.anonKey, 'content-type': 'application/json' }, body: JSON.stringify(v) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error_description || j.msg);
    token = j.access_token; sessionStorage.setItem('rc_token', token); route();
  });
}

// ---- komponen ----
function ask(title, fields, onOk) {
  dlg.innerHTML = `<form><h1>${esc(title)}</h1>${fields.map(f => `<label>${esc(f.label || f.k)}${
    f.options ? `<select name="${f.k}">${f.options.map(o => `<option ${o === f.value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
    : f.area ? `<textarea name="${f.k}" rows="${f.rows || 3}">${esc(f.value)}</textarea>`
    : `<input name="${f.k}" type="${f.type || 'text'}" step="any" value="${esc(f.value)}">`}</label>`).join('')}
    <p class="err"></p><div class="bar"><button class="primary">Simpan</button><button type="button" id="x">Batal</button></div></form>`;
  $('#x', dlg).onclick = () => dlg.close();
  $('form', dlg).onsubmit = async e => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(e.target)].filter(([, x]) => x !== ''));
    try { await onOk(v); dlg.close(); } catch (err) { $('.err', dlg).textContent = err.message; }
  };
  dlg.showModal();
}
const download = (name, rows) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([xlsx(rows)]));
  a.download = name + '.xlsx'; a.click(); URL.revokeObjectURL(a.href);
};

// Tabel ala Excel: filter per kolom, klik judul untuk urut, export yang sedang tampil.
function grid(el, rows, cols, { name = 'data', onRow } = {}) {
  let sort = null, dir = 1;
  const filters = {};
  const text = (r, c) => { const v = r[c.k]; return v == null ? '' : typeof v === 'object' ? Object.entries(v).map(([a, b]) => `${a}:${b}`).join(' ') : String(v); };
  el.innerHTML = `<div class="bar"><span class="count"></span><button class="xl">Export Excel</button></div><div class="scroll"><table><thead>
    <tr>${cols.map(c => `<th data-k="${c.k}">${esc(c.t)}</th>`).join('')}</tr>
    <tr class="filter">${cols.map(c => `<th><input data-f="${c.k}" placeholder="filter"></th>`).join('')}</tr></thead><tbody></tbody></table></div>`;
  let shown = rows;
  const draw = () => {
    shown = rows.filter(r => cols.every(c => !filters[c.k] || text(r, c).toLowerCase().includes(filters[c.k])));
    if (sort) shown = [...shown].sort((a, b) => dir * (typeof a[sort.k] === 'number' ? a[sort.k] - b[sort.k] : text(a, sort).localeCompare(text(b, sort), 'id', { numeric: true })));
    $('.count', el).textContent = `${shown.length} baris`;
    $('tbody', el).innerHTML = shown.map((r, i) => `<tr data-i="${i}" class="${onRow ? 'click' : ''}">${cols.map(c =>
      `<td class="${typeof r[c.k] === 'number' ? 'num' : ''} ${c.k === 'status' ? esc(r[c.k]) : ''}">${esc(c.money ? rp(r[c.k]) : typeof r[c.k] === 'number' ? fmt(r[c.k]) : text(r, c))}</td>`).join('')}</tr>`).join('');
  };
  el.oninput = e => { if (e.target.dataset.f) { filters[e.target.dataset.f] = e.target.value.toLowerCase(); draw(); } };
  el.onclick = e => {
    const k = e.target.dataset.k;
    if (k) { dir = sort?.k === k ? -dir : 1; sort = cols.find(c => c.k === k); draw(); return; }
    if (e.target.classList.contains('xl')) return download(name, shown);
    const tr = e.target.closest('tbody tr');
    if (tr && onRow) onRow(shown[tr.dataset.i]);
  };
  draw();
}
const col = (s) => s.split(',').map(x => { const [k, t, m] = x.split(':'); return { k, t: t || k, money: m === 'rp' }; });
const page = (title, buttons = []) => {
  main.innerHTML = `<h1>${esc(title)}</h1><div class="bar" id="act"></div><div id="body"></div>`;
  for (const [label, fn, primary] of buttons) {
    const b = document.createElement('button'); b.textContent = label; if (primary) b.className = 'primary';
    b.onclick = () => Promise.resolve(fn()).catch(e => alert(e.message));
    $('#act').append(b);
  }
  return $('#body');
};

// ---- halaman ----
async function stok() {
  const rows = await rpc('items.list');
  const whs = (await rpc('master.list', { entity: 'warehouses' })).map(w => w.code);
  const item = (r = {}) => ask(r.sku ? 'Ubah barang' : 'Barang baru',
    ['sku', 'name', 'brand', 'grp', 'sub_grp', 'uom', 'vendor', 'sell_price', 'cost', 'min_stock'].map(k => ({ k, value: r[k], label: { grp: 'grup', sub_grp: 'sub grup', sell_price: 'harga jual', cost: 'harga modal', min_stock: 'stok minimum' }[k] })),
    async data => { await rpc('master.save', { entity: 'items', data }); stok(); });
  const move = () => ask('Transaksi stok', [
    { k: 'type', label: 'jenis', options: ['masuk', 'keluar', 'mutasi', 'koreksi'] },
    { k: 'sku', options: rows.map(r => r.sku) }, { k: 'qty', label: 'jumlah', type: 'number' },
    { k: 'from', label: 'dari gudang (keluar/mutasi)', options: ['', ...whs] },
    { k: 'to', label: 'ke gudang (masuk/mutasi)', options: ['', ...whs] },
    { k: 'ref', label: 'no. dokumen' }, { k: 'note', label: 'catatan / alasan' }],
    async v => { await rpc('stock.post', { ...v, qty: Number(v.qty) }); stok(); });
  const body = page('Stok', [['+ Transaksi stok', move, true], ['+ Barang', () => item()],
    ['+ Gudang', () => ask('Gudang baru', [{ k: 'code', label: 'kode' }, { k: 'name', label: 'nama' }], async data => { await rpc('master.save', { entity: 'warehouses', data }); stok(); })]]);
  grid(body, rows, col('sku:SKU,name:Nama,grp:Grup,brand:Brand,vendor:Vendor,on_hand:Sisa,reserved:Dipesan,available:Tersedia,per_gudang:Per gudang,status:Status,sell_price:Harga jual:rp,butuh:Butuh aksesoris'), { name: 'stok', onRow: item });
}

async function log() {
  const body = page('Log keluar, masuk, mutasi');
  grid(body, (await rpc('log.movements')).map(r => ({ ...r, ts: new Date(r.ts).toLocaleString('id-ID') })),
    col('id:No,ts:Waktu,type:Jenis,sku:SKU,name:Nama,from:Dari,to:Ke,qty:Jumlah,ref:Dokumen,note:Catatan,actor:Akun,via:Lewat,reverses:Membatalkan'),
    { name: 'log-stok', onRow: r => r.type !== 'batal' && ask(`Batalkan transaksi ${r.id}?`, [{ k: 'note', label: 'alasan' }], async v => { await rpc('stock.reverse', { id: r.id, note: v.note }); log(); }) });
}

async function audit() {
  const rows = (await rpc('log.audit')).map(r => {
    const changed = Object.keys(r.after || r.before).filter(k => JSON.stringify(r.before?.[k]) !== JSON.stringify(r.after?.[k]));
    return { ...r, ts: new Date(r.ts).toLocaleString('id-ID'), detail: changed.map(k => r.before && r.after ? `${k}: ${JSON.stringify(r.before[k])} → ${JSON.stringify(r.after[k])}` : k).join('; ').slice(0, 300) };
  });
  grid(page('Aktivitas akun'), rows, col('ts:Waktu,actor:Akun,via:Lewat,tbl:Data,action:Aksi,row_key:Kunci,detail:Perubahan'), { name: 'audit' });
}

const master = (title, entity, fields) => async () => {
  const edit = (r = {}) => ask(title, fields.map(k => k === 'role' ? { k, options: ['viewer', 'gudang', 'sales', 'designer', 'admin', 'owner'], value: r[k] } : { k, value: r[k] }),
    async data => { await rpc('master.save', { entity, data }); master(title, entity, fields)(); });
  grid(page(title, [['+ Tambah', () => edit(), true]]), await rpc('master.list', { entity }), col(fields.join(',')), { name: entity, onRow: edit });
};

const parseLines = text => text.split('\n').map(s => s.trim()).filter(Boolean).map(s => {
  const [sku, qty, room, price] = s.split(',').map(x => x.trim());
  return { sku, qty: Number(qty), room, price: price ? Number(price) : undefined };
});
function quoteForm(q = {}, lines = [], done = r => (location.hash = '#/quotation/' + r.number)) {
  ask(q.number ? 'Revisi ' + q.number : 'Quotation baru', [
    { k: 'customer', value: q.customer }, { k: 'project', label: 'proyek', value: q.project }, { k: 'designer', value: q.designer },
    { k: 'discount_pct', label: 'diskon %', type: 'number', value: q.discount_pct ?? 0 },
    { k: 'lines', label: 'barang, satu per baris: SKU, jumlah, ruang, harga (kosong = harga lama / harga jual)', area: true, rows: 8, value: lines.map(l => [l.sku, l.qty, l.room || '', l.price || ''].join(', ')).join('\n') }],
    async v => done(await rpc('quote.save', { ...v, number: q.number, design_id: q.design_id, discount_pct: Number(v.discount_pct || 0), lines: parseLines(v.lines || '') })));
}

async function quotation(number) {
  if (!number) {
    const rows = await rpc('quote.list');
    return grid(page('Quotation', [['+ Quotation', () => quoteForm(), true]]), rows,
      col('number:Nomor,rev:Rev,date:Tanggal,customer:Customer,project:Proyek,designer:Designer,status:Status,total:Total:rp,paid:Dibayar:rp'),
      { name: 'quotation', onRow: r => (location.hash = '#/quotation/' + r.number) });
  }
  const q = await rpc('quote.get', { number }), c = q.company;
  const next = { draft: 'disetujui', disetujui: 'terkirim', terkirim: 'deal', deal: 'selesai' }[q.status];
  const setStatus = async status => {
    if (!confirm(`Ubah ${number} menjadi ${status}?`)) return;
    const r = await rpc('quote.status', { number, status });
    if (r.stok_kurang.length) alert('Status deal. Perlu pesan barang:\n' + r.stok_kurang.join('\n'));
    quotation(number);
  };
  const body = page('Quotation ' + number, [
    ['Cetak / PDF', () => print(), true],
    ...(next ? [['Tandai ' + next, () => setStatus(next)]] : []),
    ...(['draft', 'disetujui', 'terkirim'].includes(q.status) ? [['Revisi', () => quoteForm(q, q.lines, () => quotation(number))]] : []),
    ...(['deal', 'selesai'].includes(q.status) ? [['+ Pembayaran', () => ask('Pembayaran', [{ k: 'amount', label: 'jumlah', type: 'number' }, { k: 'date', label: 'tanggal', type: 'date' }, { k: 'ref', label: 'referensi' }], async v => { await rpc('payment.add', { ...v, number, amount: Number(v.amount) }); quotation(number); })]] : []),
    ...(!['selesai', 'batal'].includes(q.status) ? [['Batalkan', () => setStatus('batal')]] : []),
    ['Export Excel', () => download(number, q.lines)],
  ]);
  // Versi cetak untuk customer: tanpa HPP dan profit.
  const rooms = [...new Set(q.lines.map(l => l.room || ''))];
  body.innerHTML = `<p class="noprint">Status: <b>${esc(q.status)}</b> · Dibayar ${rp(q.paid)}${q.hpp != null ? ` · HPP ${rp(q.hpp)} · Profit kotor ${rp(q.gross_profit)}` : ''}</p>
  ${q.payments.length ? `<table class="noprint pays"><tr><th>Tanggal</th><th>Jumlah</th><th>Referensi</th><th>Akun</th><th>Alasan batal</th><th></th></tr>${q.payments.map(x =>
    `<tr><td>${esc(x.date)}</td><td class="num">${rp(x.amount)}</td><td>${esc(x.ref)}</td><td>${esc(x.actor)}</td><td>${esc(x.note)}</td><td>${x.reverses ? 'pembatal' : x.reversed ? 'dibatalkan' : `<button data-pay="${Number(x.id)}">Batalkan</button>`}</td></tr>`).join('')}</table>` : ''}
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
  body.onclick = e => {
    const id = Number(e.target.dataset.pay);
    if (id) ask('Batalkan pembayaran', [{ k: 'note', label: 'alasan' }], async v => { await rpc('payment.reverse', { id, note: v.note }); quotation(number); });
  };
}

async function dashboard() {
  const d = await rpc('dashboard');
  const card = (t, v) => `<div class="card"><small>${t}</small><div>${v}</div></div>`;
  const body = page('Dashboard', d.sku ? [] : [['Muat data contoh (bisa dicoba)', muatContoh, true]]);
  body.innerHTML = `<div class="cards">${card('Jumlah SKU', d.sku)}${card('Habis', d.habis)}${card('Menipis', d.menipis)}${card('Nilai stok (harga jual)', rp(d.nilai_stok_jual))}${d.nilai_stok_modal != null ? card('Nilai stok (modal)', rp(d.nilai_stok_modal)) : ''}${card('Piutang', rp(d.piutang))}${card('SKU tanpa harga', d.sku_tanpa_harga)}</div>
    <h1>Penjualan per status</h1><div id="s"></div><h1>DEAL per bulan</h1><div id="m"></div><h1>Perlu dipesan</h1><div id="o"></div>`;
  grid($('#s'), d.per_status, col('status:Status,jumlah:Jumlah,nilai:Nilai:rp'), { name: 'status' });
  grid($('#m'), d.per_bulan, col('bulan:Bulan,jumlah:Jumlah,nilai:Nilai:rp'), { name: 'bulanan' });
  grid($('#o'), d.perlu_dipesan, col('sku:SKU,name:Nama,tersedia:Tersedia,min_stock:Minimum'), { name: 'perlu-dipesan' });
}

async function muatContoh() {
  if (!confirm('Isi database dengan barang, denah, dan quotation CONTOH (harga karangan)?')) return;
  const x = await (await fetch('contoh.json')).json();
  await rpc('import.items', { rows: x.rows, relations: x.relations, commit: true });
  await rpc('design.save', { name: x.design.name, customer: x.design.customer, design: x.design.data });
  await rpc('quote.save', x.quotation);
  route();
}

async function pengaturan() {
  const s = await rpc('settings.get');
  const body = page('Pengaturan', [['Ubah', () => ask('Pengaturan quotation', [{ k: 'company', label: 'nama perusahaan', value: s.company }, { k: 'address', label: 'alamat', value: s.address }, { k: 'phone', label: 'telepon', value: s.phone }, { k: 'terms', label: 'syarat', area: true, value: s.terms }, { k: 'tax_pct', label: 'pajak %', type: 'number', value: s.tax_pct }], async data => { await rpc('settings.save', { data }); pengaturan(); }), true]]);
  body.innerHTML = `<div class="card">${Object.entries(s).map(([k, v]) => `<p><small>${esc(k)}</small><br>${esc(v) || '–'}</p>`).join('')}</div>`;
}

// ---- denah ----
async function denah(id) {
  if (!id) {
    const rows = await rpc('design.list');
    return grid(page('Denah', [['+ Denah baru', () => ask('Denah baru', [{ k: 'name', label: 'nama' }, { k: 'customer' }], async v => {
      const r = await rpc('design.save', { ...v, design: { rooms: [], items: [] } }); location.hash = '#/denah/' + r.id;
    }), true]]), rows, col('name:Nama,customer:Customer,rev:Rev,updated_by:Diubah oleh'), { name: 'denah', onRow: r => (location.hash = '#/denah/' + r.id) });
  }
  const d = await rpc('design.get', { id: Number(id) });
  const items = await rpc('items.list');
  await editor({
    el: page(`Denah: ${d.name}`), design: d, items, esc, rp, fmt, ask,
    check: lines => rpc('quote.check', { lines }),
    save: async () => { d.rev = (await rpc('design.save', { id: d.id, rev: d.rev, design: d.data })).rev; },
    quote: lines => {
      // tawarkan aksesoris wajib (mis. driver) yang belum ada di denah
      const extra = {};
      for (const l of lines) for (const sku of items.find(i => i.sku === l.sku)?.butuh || []) extra[sku] = (extra[sku] || 0) + l.qty;
      for (const l of lines) if (extra[l.sku]) extra[l.sku] -= l.qty;
      const add = Object.entries(extra).filter(([, qty]) => qty > 0).map(([sku, qty]) => ({ sku, qty, room: 'Aksesoris' }));
      const yes = add.length && confirm('Tambahkan aksesoris wajib?\n' + add.map(a => `${a.qty} x ${a.sku}`).join('\n'));
      quoteForm({ customer: d.customer, project: d.name, design_id: d.id }, yes ? [...lines, ...add] : lines);
    },
  });
}

// ---- navigasi ----
const PAGES = {
  dashboard: ['Dashboard', dashboard], stok: ['Stok', stok], log: ['Log stok', log], denah: ['Denah 2D/3D', denah], quotation: ['Quotation', quotation],
  vendor: ['Vendor', master('Vendor', 'vendors', ['name', 'country', 'contact', 'email', 'phone', 'notes'])],
  customer: ['Customer', master('Customer', 'customers', ['name', 'address', 'contact', 'email', 'phone', 'notes'])],
  team: ['Team', master('Team', 'members', ['email', 'name', 'role'])],
  aktivitas: ['Aktivitas akun', audit], pengaturan: ['Pengaturan', pengaturan],
};
async function route() {
  const [, name = 'dashboard', arg] = location.hash.split('/');
  const [, fn] = PAGES[name] || PAGES.dashboard;
  $('#nav').innerHTML = '<b>VoltCraft</b>' + Object.entries(PAGES).map(([k, [t]]) => `<a href="#/${k}" class="${k === name ? 'on' : ''}">${t}</a>`).join('');
  main.onclick = main.oninput = null;
  document.body.classList.toggle('wide', name === 'denah' && !!arg);
  try { await fn(arg && decodeURIComponent(arg)); }
  catch (e) { main.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
addEventListener('hashchange', route);
if (cfg.mode === 'supabase' && !cfg.url) main.textContent = 'Isi web/config.js dengan URL dan anon key Supabase.';
else if (cfg.mode === 'supabase' && !token) login();
else route();
