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

// Tabel seperti halaman Database di Fleet: kotak bersudut siku, nomor baris, pilih sel (klik/panah, Ctrl+C), klik ganda atau Enter untuk buka,
// filter per kolom, klik judul untuk urut, export yang sedang tampil.
function grid(el, rows, cols, { name = 'data', onRow, add } = {}) {
  let sort = null, dir = 1, sel = null;
  const filters = {};
  const text = (r, c) => { const v = r[c.k]; return v == null ? '' : typeof v === 'object' ? Object.entries(v).map(([a, b]) => `${a}:${b}`).join(' ') : String(v); };
  el.innerHTML = `<div class="xsheet"><div class="bar"><button class="xl">Export Excel</button><span class="count"></span></div><div class="scroll sheet" tabindex="0"><table><thead>
    <tr class="head"><th class="rn">#</th>${cols.map(c => `<th data-k="${c.k}">${esc(c.t)}</th>`).join('')}</tr>
    <tr class="filter"><th class="rn"></th>${cols.map(c => `<th><input data-f="${c.k}" placeholder="filter"></th>`).join('')}</tr></thead><tbody></tbody>${add ? `<tfoot><tr class="new"><th class="rn">+</th>${cols.map(c => `<td>${!add.fields.includes(c.k) ? '' : add.options?.[c.k]
      ? `<select data-new="${c.k}" aria-label="${esc(c.t)}">${add.options[c.k].map(o => `<option>${esc(o)}</option>`).join('')}</select>`
      : `<input data-new="${c.k}" aria-label="${esc(c.t)}" placeholder="${esc(c.t)} baru">`}</td>`).join('')}</tr></tfoot>` : ''}</table></div></div>`;
  let shown = rows;
  const box = $('.sheet', el);
  const select = (r, c) => {
    for (const x of box.querySelectorAll('.sel, .hl')) x.classList.remove('sel', 'hl');
    sel = null;
    const tr = $('tbody', el).rows[r], td = tr?.cells[c + 1];
    if (!td) return;
    sel = { r, c };
    td.classList.add('sel'); tr.cells[0].classList.add('hl');
    td.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const open = () => sel && onRow && onRow(shown[sel.r]);
  const draw = () => {
    shown = rows.filter(r => cols.every(c => !filters[c.k] || text(r, c).toLowerCase().includes(filters[c.k])));
    if (sort) shown = [...shown].sort((a, b) => dir * (typeof a[sort.k] === 'number' ? a[sort.k] - b[sort.k] : text(a, sort).localeCompare(text(b, sort), 'id', { numeric: true })));
    $('.count', el).textContent = `${shown.length} baris`;
    for (const th of el.querySelectorAll('th[data-k]')) th.dataset.sort = sort?.k === th.dataset.k ? (dir > 0 ? '▲' : '▼') : '';
    $('tbody', el).innerHTML = shown.map((r, i) => `<tr><th class="rn">${i + 1}</th>${cols.map(c =>
      `<td class="${typeof r[c.k] === 'number' ? 'num' : ''} ${c.k === 'status' ? esc(r[c.k]) : ''}">${esc(c.money ? rp(r[c.k]) : typeof r[c.k] === 'number' ? fmt(r[c.k]) : text(r, c))}</td>`).join('')}</tr>`).join('');
    sel = null;
    for (const x of box.querySelectorAll('.hl')) x.classList.remove('hl');
  };
  el.oninput = e => { if (e.target.dataset.f) { filters[e.target.dataset.f] = e.target.value.toLowerCase(); draw(); } };
  el.onclick = e => {
    const k = e.target.dataset.k;
    if (k) { dir = sort?.k === k ? -dir : 1; sort = cols.find(c => c.k === k); draw(); return; }
    if (e.target.classList.contains('xl')) return download(name, shown);
    const td = e.target.closest('tbody td');
    if (td) { select(td.parentNode.sectionRowIndex, td.cellIndex - 1); box.focus({ preventScroll: true }); }
  };
  el.ondblclick = e => { if (e.target.closest('tbody td')) open(); };
  let saving = false;
  const addRow = async () => {
    const data = Object.fromEntries([...el.querySelectorAll('[data-new]')].map(x => [x.dataset.new, x.value.trim()]).filter(([, v]) => v !== ''));
    const missing = add.required.filter(k => !data[k]);
    if (missing.length) return $(`[data-new="${missing[0]}"]`, el).focus();
    const key = add.required[0];
    if (rows.some(r => String(r[key]).toLowerCase() === data[key].toLowerCase())) return alert(`${data[key]} sudah ada. Klik dua kali barisnya untuk mengubah.`);
    saving = true;
    try { await add.save(data); $('[data-new]', main)?.focus(); }
    catch (err) { alert(err.message); }
    finally { saving = false; }
  };
  el.onkeydown = e => {
    if (e.target.dataset.new) { if (e.key === 'Enter' && !saving) { e.preventDefault(); addRow(); } return; }
    if (!sel || e.target !== box) return;
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (step) {
      e.preventDefault();
      select(Math.min(shown.length - 1, Math.max(0, sel.r + step[0])), Math.min(cols.length - 1, Math.max(0, sel.c + step[1])));
    } else if (e.key === 'Enter') { e.preventDefault(); open(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'c') { e.preventDefault(); navigator.clipboard.writeText($('.sel', box).textContent); }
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
  grid(body, rows, col('sku:SKU,name:Nama,grp:Grup,brand:Brand,vendor:Vendor,on_hand:Sisa,reserved:Dipesan,available:Tersedia,per_gudang:Per gudang,status:Status,sell_price:Harga jual:rp,butuh:Butuh aksesoris'), { name: 'stok', onRow: item, add: { fields: ['sku', 'name', 'grp', 'brand', 'vendor', 'sell_price'], required: ['sku', 'name'],
    save: async data => { await rpc('master.save', { entity: 'items', data }); await stok(); } } });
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
  const add = { fields, required: entity === 'members' ? ['email', 'role'] : ['name'], options: { role: ['viewer', 'gudang', 'sales', 'designer', 'admin', 'owner'] },
    save: async data => { await rpc('master.save', { entity, data }); await master(title, entity, fields)(); } };
  grid(page(title, [['+ Tambah', () => edit(), true]]), await rpc('master.list', { entity }), col(fields.join(',')), { name: entity, onRow: edit, add });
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

// Gudang digambar isometrik: satu gedung per gudang, tinggi mengikuti jumlah unit.
function gudangSvg(whs, items) {
  const data = whs.slice(0, 5).map(w => ({ ...w,
    unit: items.reduce((t, r) => t + Number(r.per_gudang?.[w.code] || 0), 0),
    sku: items.filter(r => Number(r.per_gudang?.[w.code]) > 0).length }));
  const max = Math.max(1, ...data.map(d => d.unit)), W = Math.max(3, data.length) * 250 + 40;
  const left = (W - data.length * 250) / 2;
  const at = i => [left + 125 + i * 250, 228 + (i % 2) * 26];
  const roads = data.slice(1).map((_, i) => {
    const [x1, y1] = at(i), [x2, y2] = at(i + 1), mx = (x1 + x2) / 2;
    return `<path d="M${x1} ${y1 + 30}L${mx} ${(y1 + y2) / 2 + 68}L${x2} ${y2 + 30}" fill="none" stroke="var(--c${i % 2 ? 1 : 4})" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${mx}" cy="${(y1 + y2) / 2 + 68}" r="4" fill="var(--card)" stroke="var(--c${i % 2 ? 1 : 4})" stroke-width="2.5"/>`;
  }).join('');
  const blocks = data.map((d, i) => {
    const [cx, cy] = at(i), h = 26 + 74 * d.unit / max;
    const p = (x, y, z) => `${(cx + (x - y) * .866).toFixed(1)},${(cy + (x + y) * .5 - z).toFixed(1)}`;
    const face = (pts, fill) => `<polygon points="${pts.map(v => p(...v)).join(' ')}" fill="${fill}" stroke="#45557a" stroke-width="1" stroke-linejoin="round"/>`;
    const roof = [-40, -15, 10, 35].map(x => `<path d="M${p(x, -40, h)}L${p(x, 40, h)}" stroke="#45557a" fill="none"/>`).join('');
    const doors = [-48, -16, 16].map(x => face([[x, 40, 0], [x + 20, 40, 0], [x + 20, 40, 17], [x, 40, 17]], '#3b76e8')).join('');
    const strip = face([[65, -30, h - 16], [65, 30, h - 16], [65, 30, h - 8], [65, -30, h - 8]], '#8fb0f2');
    const ty = cy - 52 - h - 40;
    return `<g><title>${esc(d.name)}: ${fmt(d.unit)} unit, ${d.sku} SKU</title><ellipse cx="${cx}" cy="${cy + 14}" rx="112" ry="40" fill="#2563eb" opacity=".07"/>
      ${face([[-65, 40, 0], [65, 40, 0], [65, 40, h], [-65, 40, h]], '#27324a')}${face([[65, -40, 0], [65, 40, 0], [65, 40, h], [65, -40, h]], '#202a40')}
      ${face([[-65, -40, h], [65, -40, h], [65, 40, h], [-65, 40, h]], '#333f5c')}${roof}${doors}${strip}
      <rect x="${cx - 78}" y="${ty}" width="156" height="40" rx="10" fill="var(--muted-bg)" stroke="var(--line)"/>
      <text x="${cx}" y="${ty + 17}" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--ink)">${esc(String(d.name || d.code).slice(0, 20))}</text>
      <text x="${cx}" y="${ty + 32}" text-anchor="middle" font-size="11" fill="var(--mut)">${fmt(d.unit)} unit, ${d.sku} SKU</text></g>`;
  }).join('');
  const grid = Array.from({ length: 14 }, (_, i) => `<path d="M${i * 130 - 600} 0l600 346M${i * 130} 0l-600 346"/>`).join('');
  return `<svg viewBox="0 0 ${W} 330" role="img" aria-label="Isi tiap gudang"><g stroke="#2563eb" stroke-opacity=".07">${grid}</g>${roads}${blocks}</svg>`;
}

const STATUS = [['draft', '#8a94a8'], ['disetujui', 'var(--c3)'], ['terkirim', 'var(--c1)'], ['deal', 'var(--c5)'], ['selesai', 'var(--c4)']];

async function dashboard() {
  const [d, items, whs] = await Promise.all([rpc('dashboard'), rpc('items.list'), rpc('master.list', { entity: 'warehouses' })]);
  const tasks = await rpc('task.list').catch(() => []); // database lama tanpa migrasi 0002
  const card = (t, v, cls = '') => `<div class="card kpi ${cls}"><small>${t}</small><b>${v}</b></div>`;
  const box = (title, html) => `<section class="card"><h2>${title}</h2>${html}</section>`;
  const body = page('Dashboard', d.sku ? [] : [['Muat data contoh (bisa dicoba)', muatContoh, true]]);

  const top = Math.max(1, ...d.per_status.map(r => Number(r.nilai)));
  const pipe = STATUS.map(([st, color]) => {
    const r = d.per_status.find(x => x.status === st) || { jumlah: 0, nilai: 0 };
    return `<div class="pipe"><span>${st}</span><div class="track"><i style="width:${100 * r.nilai / top}%;background:${color}"></i></div><span>${r.jumlah} quo<br>${rp(r.nilai)}</span></div>`;
  }).join('');

  const groups = Object.entries(Object.groupBy(items, r => r.grp || 'Lainnya')).sort((a, b) => b[1].length - a[1].length).slice(0, 4);
  const rings = groups.map(([g, rows], i) => {
    const ok = rows.filter(r => r.status === 'aman').length, pct = Math.round(100 * ok / rows.length);
    return `<div class="ring"><i style="background:conic-gradient(var(--c${i + 1}) ${pct}%, var(--muted-bg) 0)">${pct}%</i><small>${esc(g)}<br>${ok} dari ${rows.length} aman</small></div>`;
  }).join('');

  const peak = Math.max(1, ...d.per_bulan.map(r => Number(r.nilai)));
  const months = d.per_bulan.slice(-12).map(r => `<div title="${r.jumlah} quotation"><span>${(r.nilai / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt</span><i style="height:${Math.max(3, 120 * r.nilai / peak)}px"></i>${esc(r.bulan)}</div>`).join('');

  body.innerHTML = `<div class="card hero"><h2>Isi gudang</h2>${gudangSvg(whs, items)}</div>
    ${tasks.length ? `<div class="projects">${projectBars(tasks)}</div>` : ''}
    <div class="kpis">${card('Jumlah SKU', fmt(d.sku))}${card('Habis', d.habis, d.habis ? 'alert' : '')}${card('Menipis', d.menipis, d.menipis ? 'caution' : '')}${card('SKU tanpa harga', d.sku_tanpa_harga)}${card('Nilai stok (harga jual)', rp(d.nilai_stok_jual), 'money')}${d.nilai_stok_modal != null ? card('Nilai stok (modal)', rp(d.nilai_stok_modal), 'money') : ''}${card('Piutang', rp(d.piutang), 'money')}</div>
    <div class="split">${box('Quotation per status', pipe)}${box('Kesehatan stok per grup', rings ? `<div class="rings">${rings}</div>` : '<p class="empty">Belum ada barang.</p>')}</div>
    <div class="split">${box('Penjualan deal per bulan', months ? `<div class="bars">${months}</div>` : '<p class="empty">Belum ada quotation berstatus deal.</p>')}${box('Perlu dipesan', '<div id="o"></div>')}</div>`;
  main.onclick = e => {
    const project = e.target.closest('.proj')?.dataset.project;
    if (project) { projectFilter = project; location.hash = '#/proyek'; }
  };
  grid($('#o'), d.perlu_dipesan, col('sku:SKU,name:Nama,tersedia:Tersedia,min_stock:Minimum'), { name: 'perlu-dipesan' });
}

// ---- papan tugas proyek ----
const COLS = [['todo', 'Belum dikerjakan'], ['doing', 'Dikerjakan'], ['review', 'Diperiksa'], ['done', 'Selesai']];
const progress = t => t.checklist?.length ? Math.round(100 * t.checklist.filter(c => c.done).length / t.checklist.length) : t.status === 'done' ? 100 : 0;
let projectNames = []; // warna bergiliran menurut urutan nama proyek
const tint = name => Math.max(0, projectNames.indexOf(name)) % 5;
const initials = name => String(name).split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
function projectBars(tasks) {
  projectNames = [...new Set(tasks.map(t => t.project))].sort();
  return Object.entries(Object.groupBy(tasks, t => t.project)).map(([name, list]) => {
    const pct = Math.round(list.reduce((s, t) => s + (t.status === 'done' ? 100 : progress(t)), 0) / list.length);
    return `<button class="proj t${tint(name)}" data-project="${esc(name)}"><b>${esc(name)}</b><span>${list.filter(t => t.status === 'done').length} dari ${list.length} tugas selesai</span><span class="track"><i style="width:${pct}%"></i></span><em>${pct}%</em></button>`;
  }).join('');
}

let projectFilter = '';
async function proyek() {
  const all = await rpc('task.list');
  if (!all.some(t => t.project === projectFilter)) projectFilter = '';
  const act = fn => fn().then(proyek).catch(e => alert(e.message));
  const edit = (t = {}) => {
    ask(t.id ? 'Ubah tugas' : 'Tugas baru', [
      { k: 'project', label: 'proyek', value: t.project || projectFilter },
      { k: 'title', label: 'judul tugas', value: t.title },
      { k: 'status', options: COLS.map(c => c[0]), value: t.status || 'todo' },
      { k: 'checklist', label: 'checklist, satu per baris (awali [x] bila selesai)', area: true, rows: 5, value: (t.checklist || []).map(c => (c.done ? '[x] ' : '') + c.t).join('\n') },
      { k: 'assignee', label: 'penanggung jawab', value: t.assignee },
      { k: 'due', label: 'tenggat', type: 'date', value: t.due },
      { k: 'tags', label: 'label, pisahkan dengan koma', value: t.tags },
      { k: 'note', label: 'catatan', value: t.note },
    ], async v => {
      const checklist = (v.checklist || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => ({ t: s.replace(/^\[x\]\s*/i, ''), done: /^\[x\]/i.test(s) }));
      await rpc('task.save', { id: t.id, project: '', title: '', assignee: '', due: '', tags: '', note: '', ...v, checklist });
      proyek();
    });
    if (!t.id) return;
    const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Hapus tugas';
    del.onclick = () => { if (confirm(`Hapus tugas "${t.title}"?`)) { dlg.close(); act(() => rpc('task.delete', { id: t.id })); } };
    $('.bar', dlg).append(del);
  };
  const body = page('Proyek', [['+ Tugas', () => edit(), true]]);
  const today = new Date().toLocaleDateString('sv');
  const shown = all.filter(t => !projectFilter || t.project === projectFilter);
  const cardHtml = t => `<article class="task t${tint(t.project)}" draggable="true" tabindex="0" data-id="${t.id}">
    <div class="tags"><span>${esc(t.project)}</span>${(t.tags || '').split(',').filter(x => x.trim()).map(x => `<span>#${esc(x.trim())}</span>`).join('')}</div>
    <h3>${esc(t.title)}</h3>
    ${(t.checklist || []).map((c, i) => `<label><input type="checkbox" data-check="${i}" ${c.done ? 'checked' : ''}>${esc(c.t)}</label>`).join('')}
    ${t.note ? `<p>${esc(t.note)}</p>` : ''}
    <div class="meter"><span>Progres</span><span>${progress(t)}%</span></div>
    <div class="dots" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i class="${i < Math.round(progress(t) * .12) ? 'on' : ''}"></i>`).join('')}</div>
    <footer>${t.assignee ? `<span class="who" title="${esc(t.assignee)}">${esc(initials(t.assignee))}</span>` : '<span></span>'}${t.due ? `<span class="${t.due < today && t.status !== 'done' ? 'late' : ''}">${t.due < today && t.status !== 'done' ? 'Lewat tenggat ' : 'Tenggat '}${esc(t.due)}</span>` : ''}</footer></article>`;
  body.innerHTML = all.length ? `<div class="projects">${projectBars(all)}</div>
    <div class="board">${COLS.map(([k, title]) => { const list = shown.filter(t => t.status === k); return `<section data-col="${k}"><h2>${title}<small>${list.length}</small></h2>${list.map(cardHtml).join('')}</section>`; }).join('')}</div>`
    : '<div class="card"><h2>Belum ada tugas</h2><p class="empty">Klik "+ Tugas", atau tulis di chat: "buat tugas survey untuk proyek Rumah Budi".</p></div>';

  const find = el => all.find(t => t.id === Number(el.closest('.task')?.dataset.id));
  main.onclick = e => {
    const project = e.target.closest('.proj')?.dataset.project;
    if (project) { projectFilter = projectFilter === project ? '' : project; return proyek(); }
    const box = e.target.dataset.check, t = find(e.target);
    if (box != null) return act(() => rpc('task.save', { id: t.id, checklist: t.checklist.map((c, i) => i === Number(box) ? { ...c, done: e.target.checked } : c) }));
    if (t && !e.target.closest('label')) edit(t);
  };
  body.onkeydown = e => { if (e.key === 'Enter' && e.target.classList.contains('task')) edit(find(e.target)); };
  body.ondragstart = e => e.dataTransfer.setData('text/plain', e.target.dataset.id);
  body.ondragover = e => { if (e.target.closest('[data-col]')) e.preventDefault(); };
  body.ondrop = e => {
    const status = e.target.closest('[data-col]')?.dataset.col, id = Number(e.dataTransfer.getData('text/plain'));
    if (!status || !id) return;
    e.preventDefault(); act(() => rpc('task.save', { id, status }));
  };
  $('.proj[data-project="' + CSS.escape(projectFilter) + '"]', body)?.classList.add('on');
}

async function muatContoh() {
  if (!confirm('Isi database dengan barang, denah, dan quotation CONTOH (harga karangan)?')) return;
  const x = await (await fetch('contoh.json')).json();
  await rpc('import.items', { rows: x.rows, relations: x.relations, commit: true });
  await rpc('design.save', { name: x.design.name, customer: x.design.customer, design: x.design.data });
  await rpc('quote.save', x.quotation);
  // gudang kedua contoh, supaya mutasi dan peta gudang terlihat
  await rpc('master.save', { entity: 'warehouses', data: { code: 'CABANG', name: 'Gudang Cabang' } });
  for (const r of x.rows.slice(0, 4)) if (r.stock >= 4) await rpc('stock.post', { type: 'mutasi', sku: r.sku, qty: Math.floor(r.stock / 3), from: 'UTAMA', to: 'CABANG', note: 'contoh' });
  for (const task of x.tasks) await rpc('task.save', task);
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

// ikon garis 24x24 untuk sidebar
const ICONS = {
  brand: 'M13 2L4 14h7l-1 8 10-13h-7z',
  dashboard: 'M3 3h8v8H3zM13 3h8v5h-8zM13 12h8v9h-8zM3 15h8v6H3z',
  stok: 'M12 3l9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8',
  log: 'M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3',
  denah: 'M3 3h18v18H3zM3 11h9V3M12 15v6M12 11h4',
  quotation: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',
  vendor: 'M2 7h11v9H2zM13 10h5l3 3v3h-8M6 19a1.5 1.5 0 100-3M17 19a1.5 1.5 0 100-3',
  customer: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  team: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-4 3-6 7-6s7 2 7 6M16 4.5a3.5 3.5 0 010 6.5M18 14c3 .5 4 3 4 6',
  aktivitas: 'M3 12h4l3-8 4 16 3-8h4',
  proyek: 'M9 11l3 3 8-8M20 12v7H4V5h11',
  pengaturan: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
};
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;

// ---- navigasi ----
const PAGES = {
  dashboard: ['Dashboard', dashboard], proyek: ['Proyek', proyek], stok: ['Stok', stok], log: ['Log stok', log], denah: ['Denah 2D/3D', denah], quotation: ['Quotation', quotation],
  vendor: ['Vendor', master('Vendor', 'vendors', ['name', 'country', 'contact', 'email', 'phone', 'notes'])],
  customer: ['Customer', master('Customer', 'customers', ['name', 'address', 'contact', 'email', 'phone', 'notes'])],
  team: ['Team', master('Team', 'members', ['email', 'name', 'role'])],
  aktivitas: ['Aktivitas akun', audit], pengaturan: ['Pengaturan', pengaturan],
};
async function route() {
  const [, name = 'dashboard', arg] = location.hash.split('/');
  const [, fn] = PAGES[name] || PAGES.dashboard;
  $('#nav').innerHTML = `<div class="brand">${icon('brand')}VoltCraft</div>` + Object.entries(PAGES).map(([k, [t]]) => `<a href="#/${k}" class="${k === name ? 'on' : ''}">${icon(k)}${t}</a>`).join('');
  main.onclick = main.oninput = null;
  document.body.classList.toggle('wide', name === 'denah' && !!arg);
  try { await fn(arg && decodeURIComponent(arg)); }
  catch (e) { main.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
addEventListener('hashchange', route);
if (cfg.mode === 'supabase' && !cfg.url) main.textContent = 'Isi web/config.js dengan URL dan anon key Supabase.';
else if (cfg.mode === 'supabase' && !token) login();
else route();
