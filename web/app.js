import { xlsx } from './xlsx.js';
import { popup } from './popup.js';
import { validate, cellError } from './validate.js';
import { ask } from './form.js';
import { dragCards } from './drag.js';
import { inventory } from './inventory.js';
import { teamCards, ROLES } from './team.js';
import { monthly, omsetChart } from './chart.js';
import { VERSION } from './version.js';
import { lang, setLang } from './i18n.js';
import { icons, FILE_ICONS } from './explorer.js';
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
  ask('Login', [{ k: 'email', req: true }, { k: 'password', req: true }], async v => {
    const res = await fetch(cfg.url + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: cfg.anonKey, 'content-type': 'application/json' }, body: JSON.stringify(v) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error_description || j.msg);
    token = j.access_token; sessionStorage.setItem('rc_token', token); route();
  }, { side: false, submit: 'Masuk' });
}

// ---- komponen ----
const download = (name, rows) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([xlsx(rows)]));
  a.download = name + '.xlsx'; a.click(); URL.revokeObjectURL(a.href);
};

// Tabel seperti halaman Database di Fleet: kotak bersudut siku, nomor baris, pilih sel (klik/panah, Ctrl+C), klik ganda atau Enter untuk buka,
// filter per kolom, klik judul untuk urut, export yang sedang tampil.
const PER_PAGE = [5, 10, 20, 50, 100, 0]; // 0 = semua
function grid(el, rows, cols, { name = 'data', onRow, add, date, edit, initial, fetch: reload } = {}) {
  let sort = null, dir = 1, sel = null, at = 0, view = [];
  const range = { ...initial }, opened = new Set();
  let group = null, per = Number(localStorage.getItem('vc_per') ?? 20); // pilihan berlaku untuk semua tabel
  const filters = {};
  const text = (r, c) => { const v = r[c.k]; return v == null ? '' : typeof v === 'object' ? Object.entries(v).map(([a, b]) => `${a}:${b}`).join(' ') : String(v); };
  const label = (r, c) => c.money ? rp(r[c.k]) : typeof r[c.k] === 'number' ? fmt(r[c.k]) : text(r, c);
  // dropdown filter: nilai yang ada di kolom (waktu diringkas per hari)
  let choices, known;
  const collect = () => {
    choices = Object.fromEntries(cols.map(c => [c.k, [...new Set(rows.map(r => c.k === 'ts' ? label(r, c).split(',')[0] : label(r, c)).filter(v => v && v !== '–'))]
      .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }))]));
    known = Object.fromEntries(cols.map(c => [c.k, new Set(choices[c.k].map(v => v.toLowerCase()))]));
  };
  collect();
  // pilihan dari dropdown cocok persis ("1" tidak ikut menampilkan "10"); ketikan bebas cocok sebagian
  const match = (r, c) => {
    const f = filters[c.k];
    if (!f) return true;
    const v = label(r, c).toLowerCase();
    return c.k !== 'ts' && known[c.k].has(f) ? v === f : v.includes(f) || text(r, c).toLowerCase().includes(f);
  };
  el.innerHTML = `<div class="xsheet"><div class="bar"><button class="xl">Export Excel</button>${date ? `<label>Dari <input type="date" data-d="from"></label><label>Sampai <input type="date" data-d="to"></label><button class="all">Semua tanggal</button>` : ''}<span class="groupby"><select data-group aria-label="Kelompokkan menurut"><option value="">Kelompokkan</option>${cols.map(c => `<option value="${c.k}">${esc(c.t)}</option>`).join('')}</select></span><span class="count"></span></div><div class="scroll sheet" tabindex="0"><table><thead>
    <tr class="head"><th class="rn">#</th>${cols.map(c => `<th data-k="${c.k}" draggable="true">${esc(c.t)}</th>`).join('')}</tr>
    <tr class="filter"><th class="rn"></th>${cols.map(c => `<th><input data-f="${c.k}" list="f-${name}-${c.k}" placeholder="filter" aria-label="Filter ${esc(c.t)}"><datalist id="f-${name}-${c.k}">${choices[c.k].map(v => `<option value="${esc(v)}">`).join('')}</datalist></th>`).join('')}</tr></thead><tbody></tbody>${add ? `<tfoot><tr class="new"><th class="rn">+</th>${cols.map(c => `<td>${!add.fields.includes(c.k) ? '' : add.options?.[c.k]
      ? `<select data-new="${c.k}" aria-label="${esc(c.t)}">${add.options[c.k].map(o => `<option>${esc(o)}</option>`).join('')}</select>`
      : `<input data-new="${c.k}" aria-label="${esc(c.t)}" placeholder="${esc(c.t)} baru">`}</td>`).join('')}</tr></tfoot>` : ''}</table></div><div class="pager"><label>Baris per halaman <select data-size>${PER_PAGE.map(n => `<option value="${n}" ${n === per ? 'selected' : ''}>${n || 'Semua'}</option>`).join('')}</select></label><button data-go="-1" aria-label="Halaman sebelumnya">‹</button><span class="at"></span><button data-go="1" aria-label="Halaman berikutnya">›</button></div></div>`;
  let shown = rows;
  const box = $('.sheet', el);
  for (const x of el.querySelectorAll('[data-d]')) x.value = range[x.dataset.d] || '';
  // rentang diubah: ambil lagi dari server (ditunda sebentar supaya tidak per ketikan)
  let timer, turn = 0;
  const refetch = () => {
    if (!reload) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const mine = ++turn;
      $('.count', el).textContent = 'Memuat…';
      try {
        const next = await reload({ ...range });
        if (mine !== turn || !el.isConnected) return;
        rows = next;
        collect();
        for (const c of cols) $(`#f-${name}-${c.k}`, el).innerHTML = choices[c.k].map(v => `<option value="${esc(v)}">`).join('');
        draw();
      } catch (err) { await popup(err.message, { title: 'Gagal' }); draw(); }
    }, 500);
  };
  const select = (r, c) => {
    for (const x of box.querySelectorAll('.sel, .hl')) x.classList.remove('sel', 'hl');
    sel = null;
    const tr = $('tbody', el).rows[r], td = tr && (tr.cells[c + 1] || tr.cells[tr.cells.length - 1]);
    if (!td) return;
    sel = { r, c };
    td.classList.add('sel'); tr.cells[0].classList.add('hl');
    (tr.classList.contains('group') ? tr.cells[0] : td).scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  // master-detail: satu baris induk per nilai kolom, klik untuk membuka rinciannya
  const groupValue = r => { const v = group.money ? rp(r[group.k]) : text(r, group); return (group.k === 'ts' ? v.split(',')[0] : v) || '(kosong)'; };
  // buka/tutup kelompok dengan gerakan: tinggi sel tumbuh dari nol, atau menyusut sebelum digambar ulang
  let moving = false;
  const FLAT = { height: '0px', paddingTop: 0, paddingBottom: 0, lineHeight: '0px', opacity: 0 };
  const members = k => {
    const i = view.findIndex(x => !x.r && x.g === k), rows = [];
    for (let tr = $('tbody', el).rows[i]?.nextElementSibling; i >= 0 && tr?.classList.contains('detail'); tr = tr.nextElementSibling) rows.push(tr);
    return { head: $('tbody', el).rows[i], rows };
  };
  const slide = (rows, closing) => Promise.all(rows.flatMap((tr, n) => [...tr.cells].map(cell =>
    cell.animate(closing ? FLAT : [{ ...FLAT, offset: 0 }], { duration: closing ? 180 : 280, delay: closing ? 0 : Math.min(n, 8) * 25, easing: 'cubic-bezier(.22,1,.36,1)', fill: closing ? 'forwards' : 'backwards' }).finished))).catch(() => {});
  const toggle = async k => {
    if (moving) return;
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches, closing = opened.has(k);
    if (closing) {
      if (!still) { moving = true; await slide(members(k).rows, true); moving = false; }
      opened.delete(k);
    } else opened.add(k);
    draw();
    if (still) return;
    const { head, rows } = members(k);
    head?.querySelector('.chev')?.animate([{ transform: `rotate(${closing ? 0 : -90}deg)`, offset: 0 }], { duration: 220, easing: 'ease-out' });
    if (!closing) slide(rows, false);
  };
  const setGroup = k => { group = cols.find(c => c.k === k) || null; opened.clear(); at = 0; $('[data-group]', el).value = group?.k || ''; draw(); };
  const open = () => { const x = sel && view[sel.r]; if (!x) return; if (!x.r) { const at = sel; toggle(x.g).then(() => select(at.r, at.c)); } else if (onRow) onRow(x.r); };
  // edit langsung di sel: Enter/Tab simpan, Esc batal, klik di luar simpan (isian salah dibuang dengan pemberitahuan)
  const startEdit = (i, c, typed) => {
    const x = view[i], column = cols[c], tr = $('tbody', el).rows[i], td = tr?.cells[c + 1];
    if (!edit || !x?.r || !td || !edit.fields.includes(column.k) || edit.when?.(x.r) === false || td.classList.contains('editing')) return false;
    const r = x.r, k = column.k, old = String(r[k] ?? ''), options = edit.options?.[k];
    const input = document.createElement(options ? 'select' : 'input');
    if (options) input.innerHTML = options.map(o => `<option>${esc(o)}</option>`).join('');
    input.value = options ? old : typed ?? old;
    input.setAttribute('aria-label', column.t);
    td.classList.add('editing');
    td.textContent = '';
    td.append(input);
    input.focus();
    if (typed == null) input.select?.();
    let busy = false, done = false;
    const close = () => {
      done = true;
      td.classList.remove('editing');
      cols.forEach((other, n) => { const cell = tr.cells[n + 1]; if (!cell.classList.contains('editing')) cell.textContent = label(r, other); });
    };
    const commit = async () => {
      if (done || busy) return false;
      const { value, error } = validate(edit.rules?.[k], input.value, r[k]);
      if (error) { cellError(input, error); return false; }
      if (value === old) { close(); return true; }
      busy = true;
      try {
        await edit.save(r, k, value);
        r[k] = value !== '' && /money|pos/.test(edit.rules?.[k] || '') ? Number(value) : value;
        close();
        return true;
      } catch (err) { cellError(input, err.message); return false; }
      finally { busy = false; }
    };
    const back = (row, col) => { select(row, col); box.focus({ preventScroll: true }); };
    input.oninput = e => { e.stopPropagation(); cellError(input, ''); };
    input.onkeydown = async e => {
      if (!['Enter', 'Escape', 'Tab'].includes(e.key)) return e.stopPropagation();
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape') { close(); return back(i, c); }
      if (await commit()) back(e.key === 'Enter' ? Math.min(view.length - 1, i + 1) : i, e.key === 'Tab' ? Math.min(cols.length - 1, Math.max(0, c + (e.shiftKey ? -1 : 1))) : c);
    };
    input.onblur = async () => {
      if (done || busy || !input.isConnected) return;
      if (await commit()) return;
      const why = td.querySelector('.cellerr')?.textContent;
      close();
      if (why) popup(`${column.t}: ${why} Perubahan tidak disimpan.`, { title: 'Gagal' });
    };
    return true;
  };
  const draw = () => {
    const inRange = r => !date || ((!range.from || date(r) >= range.from) && (!range.to || date(r) <= range.to));
    shown = rows.filter(r => inRange(r) && cols.every(c => match(r, c)));
    if (sort) shown = [...shown].sort((a, b) => dir * (typeof a[sort.k] === 'number' ? a[sort.k] - b[sort.k] : text(a, sort).localeCompare(text(b, sort), 'id', { numeric: true })));
    let list, groups = 0;
    if (group) {
      const map = new Map();
      for (const r of shown) { const v = groupValue(r); if (!map.has(v)) map.set(v, []); map.get(v).push(r); }
      const keys = [...map.keys()].sort((a, b) => (sort?.k === group.k ? dir : 1) * a.localeCompare(b, 'id', { numeric: true }));
      groups = keys.length;
      shown = keys.flatMap(k => map.get(k));
      list = keys.flatMap(k => [{ g: k, n: map.get(k).length }, ...(opened.has(k) ? map.get(k).map((r, i) => ({ r, n: i + 1 })) : [])]);
    } else list = shown.map((r, i) => ({ r, n: i + 1 }));
    const pages = per ? Math.max(1, Math.ceil(list.length / per)) : 1;
    at = Math.min(pages - 1, Math.max(0, at));
    view = per ? list.slice(at * per, (at + 1) * per) : list;
    $('.count', el).textContent = `${shown.length} baris${group ? ` · ${groups} kelompok` : ''}`;
    $('.pager .at', el).textContent = `Halaman ${at + 1} / ${pages}`;
    $('[data-go="-1"]', el).disabled = at === 0;
    $('[data-go="1"]', el).disabled = at === pages - 1;
    for (const th of el.querySelectorAll('th[data-k]')) th.dataset.sort = sort?.k === th.dataset.k ? (dir > 0 ? '▲' : '▼') : '';
    $('tbody', el).innerHTML = view.map(({ r, g, n }) => !r
      ? `<tr class="group" aria-expanded="${opened.has(g)}"><th class="rn"><i class="chev" aria-hidden="true"></i></th><td colspan="${cols.length}"><span>${esc(group.t)}: <b>${esc(g)}</b> <small>${n} baris</small></span></td></tr>`
      : `<tr${group ? ' class="detail"' : ''}><th class="rn">${n}</th>${cols.map(c =>
      `<td class="${typeof r[c.k] === 'number' ? 'num' : ''} ${c.k === 'status' ? esc(r[c.k]) : ''} ${edit?.fields.includes(c.k) && edit.when?.(r) !== false ? 'edit' : ''}">${esc(label(r, c))}</td>`).join('')}</tr>`).join('');
    sel = null;
    for (const x of box.querySelectorAll('.hl')) x.classList.remove('hl');
  };
  el.oninput = e => {
    const { f, d } = e.target.dataset;
    if ('size' in e.target.dataset) { per = Number(e.target.value); localStorage.setItem('vc_per', per); at = 0; return draw(); }
    if ('group' in e.target.dataset) return setGroup(e.target.value);
    if (f) filters[f] = e.target.value.toLowerCase(); else if (d) range[d] = e.target.value; else return;
    at = 0; draw();
    if (d) refetch();
  };
  el.onclick = e => {
    if (e.target.closest('.editing')) return;
    const k = e.target.dataset.k;
    if (k) { dir = sort?.k === k ? -dir : 1; sort = cols.find(c => c.k === k); at = 0; draw(); return; }
    if (e.target.dataset.go) { at += Number(e.target.dataset.go); draw(); box.scrollTop = 0; return; }
    if (e.target.classList.contains('all')) { for (const x of el.querySelectorAll('[data-d]')) x.value = ''; range.from = range.to = ''; at = 0; draw(); refetch(); return; }
    if (e.target.classList.contains('xl')) return download(name, shown);
    const head = e.target.closest('tr.group');
    if (head) { const i = head.sectionRowIndex; toggle(view[i].g).then(() => { select(i, 0); box.focus({ preventScroll: true }); }); return; }
    const td = e.target.closest('tbody td');
    if (td) { select(td.parentNode.sectionRowIndex, td.cellIndex - 1); box.focus({ preventScroll: true }); }
  };
  el.ondblclick = e => {
    const td = e.target.closest('tbody td');
    if (!td || e.target.closest('tr.group, .editing')) return;
    if (!startEdit(td.parentNode.sectionRowIndex, td.cellIndex - 1)) open();
  };
  el.ondragstart = e => { if (e.target.dataset?.k) e.dataTransfer.setData('text/plain', e.target.dataset.k); };
  el.ondragover = e => { if (e.target.closest('.groupby')) e.preventDefault(); };
  el.ondrop = e => { if (!e.target.closest('.groupby')) return; e.preventDefault(); const k = e.dataTransfer.getData('text/plain'); if (cols.some(c => c.k === k)) setGroup(k); };
  let saving = false;
  const addRow = async () => {
    const data = {};
    for (const input of el.querySelectorAll('[data-new]')) {
      const k = input.dataset.new;
      const { value, error } = validate([add.required.includes(k) ? 'req' : '', add.rules?.[k] || ''].join(' '), input.value);
      cellError(input, error);
      if (error) return input.focus();
      if (value !== '') data[k] = value;
    }
    const key = add.required[0];
    if (add.unique !== false && rows.some(r => String(r[key]).toLowerCase() === data[key].toLowerCase())) {
      const input = $(`[data-new="${key}"]`, el);
      cellError(input, `Sudah ada. Ubah langsung di barisnya. ${add.hint || ''}`);
      return input.focus();
    }
    saving = true;
    try { await add.save(data); $('[data-new]', main)?.focus(); }
    catch (err) { await popup(err.message, { title: 'Gagal' }); }
    finally { saving = false; }
  };
  el.onkeydown = e => {
    if (e.target.dataset.new) { if (e.key !== 'Enter') cellError(e.target, ''); if (e.key === 'Enter' && !saving) { e.preventDefault(); addRow(); } return; }
    if (!sel || e.target !== box) return;
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (step) {
      e.preventDefault();
      select(Math.min(view.length - 1, Math.max(0, sel.r + step[0])), Math.min(cols.length - 1, Math.max(0, sel.c + step[1])));
    } else if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); if (!startEdit(sel.r, sel.c) && e.key === 'Enter') open(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'c') { e.preventDefault(); navigator.clipboard.writeText($('.sel', box).textContent); }
    else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && startEdit(sel.r, sel.c, e.key)) e.preventDefault();
  };
  draw();
}
const col = (s) => s.split(',').map(x => { const [k, t, m] = x.split(':'); return { k, t: t || k, money: m === 'rp' }; });
const page = (title, buttons = []) => {
  const here = location.hash.split('/')[1], pair = PAIRS.find(p => p.includes(here));
  main.innerHTML = `<h1>${esc(title)}</h1>${pair ? `<div class="sub">${pair.map(k => `<a href="#/${k}" class="${k === here ? 'on' : ''}">${PAGES[k][0]}</a>`).join('')}</div>` : ''}<div class="bar" id="act"></div><div id="body"></div>`;
  for (const [label, fn, primary] of buttons) {
    const b = document.createElement('button'); b.textContent = label; if (primary) b.className = 'primary';
    b.onclick = () => Promise.resolve(fn()).catch(e => popup(e.message, { title: 'Gagal' }));
    $('#act').append(b);
  }
  return $('#body');
};

// sakelar Grid / Tabel; pilihan diingat per halaman
function browse(el, rows, cols, opts, view) {
  const key = 'vc_view_' + opts.name;
  const show = mode => {
    localStorage.setItem(key, mode);
    el.innerHTML = `<div class="viewswitch" role="group" aria-label="Tampilan">${[['grid', '▦ Grid'], ['tabel', '☰ Tabel']].map(([k, t]) => `<button data-view="${k}" aria-pressed="${k === mode}">${t}</button>`).join('')}</div><div></div>`;
    for (const b of el.querySelectorAll('[data-view]')) b.onclick = () => show(b.dataset.view);
    if (mode !== 'grid') grid(el.lastElementChild, rows, cols, opts);
    else if (typeof view === 'function') view(el.lastElementChild);
    else icons(el.lastElementChild, rows, view);
  };
  show(localStorage.getItem(key) || (typeof view === 'function' ? 'grid' : 'tabel'));
}

// ---- halaman ----
async function stok() {
  const rows = await rpc('items.list');
  const whs = (await rpc('master.list', { entity: 'warehouses' })).map(w => w.code);
  // satu lembar per gudang: barang yang tersimpan di situ, plus barang yang belum ada di gudang mana pun; status tetap status barang (total semua gudang)
  const perWh = await Promise.all(whs.map(wh => rpc('items.list', { wh })));
  const split = rows.flatMap(({ per_gudang, ...total }) => {
    const here = whs.flatMap((wh, i) => {
      const r = perWh[i].find(x => x.sku === total.sku);
      return r && (Number(r.on_hand) || Number(r.reserved)) ? [{ ...total, gudang: wh, on_hand: r.on_hand, reserved: r.reserved, available: r.available }] : [];
    });
    return here.length ? here : [{ ...total, gudang: '' }];
  });
  const item = (r = {}) => ask(r.sku ? 'Ubah barang' : 'Barang baru',
    [{ k: 'sku', section: 'Identitas', req: true, readonly: !!r.sku }, { k: 'uom' }, { k: 'name', req: true }, { k: 'brand' }, { k: 'vendor', rule: 'keep' }, { k: 'grp' }, { k: 'sub_grp' },
      { k: 'sell_price', section: 'Harga dan stok', rule: 'keep money' }, { k: 'cost', rule: 'keep money' }, { k: 'min_stock', rule: 'keep money' }].map(f => ({ ...f, value: r[f.k] })),
    async data => { await rpc('master.save', { entity: 'items', data }); stok(); });
  const sheets = [...whs].sort((a, b) => ['CABANG', 'UTAMA'].indexOf(b) - ['CABANG', 'UTAMA'].indexOf(a));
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
  const cols = col('sku:SKU,name:Nama,grp:Grup,brand:Brand,vendor:Vendor,on_hand:Sisa,reserved:Dipesan,available:Tersedia,status:Status,sell_price:Harga jual:rp,butuh:Butuh aksesoris');
  body.innerHTML = '<div></div><div class="viewswitch" role="group" aria-label="Gudang" style="justify-content:flex-start"></div>';
  const [table, tabs] = body.children;
  const show = wh => {
    gudang = wh;
    localStorage.setItem('vc_gudang', wh);
    tabs.innerHTML = sheets.map(w => `<button data-wh="${esc(w)}" aria-pressed="${w === wh}">${esc(w)}</button>`).join('');
    for (const b of tabs.children) b.onclick = () => show(b.dataset.wh);
    grid(table, split.filter(r => r.gudang === wh || !r.gudang), cols, { name: 'stok-' + wh, onRow: item,
    edit: { fields: ['name', 'grp', 'brand', 'vendor', 'sell_price'], rules: { name: 'req', vendor: 'keep', sell_price: 'keep money' },
      save: async (r, k, v) => {
        await rpc('master.save', { entity: 'items', data: { sku: r.sku, [k]: v } });
        // lembar gudang lain ikut berubah
        for (const o of split) if (o.sku === r.sku) o[k] = k === 'sell_price' && v !== '' ? Number(v) : v;
      } },
    add: { rules: { on_hand: 'pos', sell_price: 'money' }, fields: ['sku', 'name', 'grp', 'brand', 'vendor', 'on_hand', 'sell_price'], required: ['sku', 'name'],
    save: async ({ on_hand, ...data }) => {
      // Sisa di baris baru = stok awal (sudah divalidasi oleh aturan 'pos')
      await rpc('master.save', { entity: 'items', data });
      if (on_hand) await rpc('stock.post', { type: 'masuk', sku: data.sku, qty: Number(on_hand), to: gudang, note: `stok awal (${gudang})` }).catch(e => popup('Barang tersimpan, tapi stok awal gagal: ' + e.message, { title: 'Gagal' }));
      await stok();
    } } });
  };
  show(gudang);
}

// tanggal lokal YYYY-MM-DD untuk filter rentang; kunci Symbol supaya tidak ikut ter-export
const DAY = Symbol('day');
const day = v => new Date(v).toLocaleDateString('sv');

// log dibuka untuk 7 hari terakhir saja, supaya tidak mengunduh seluruh riwayat
const lastWeek = () => ({ from: day(Date.now() - 6 * 864e5), to: day(Date.now()) });
// server memotong tanggal dalam UTC, jadi minta dilebihkan sehari; tabel menyaring tepatnya menurut tanggal lokal
const serverRange = ({ from, to }) => ({ ...(from && { since: day(new Date(from).getTime() - 864e5) }), ...(to && { until: day(new Date(to).getTime() + 864e5) }) });

async function log() {
  const load = async range => (await rpc('log.movements', { ...serverRange(range), limit: 5000 })).map(r => ({ ...r, ts: new Date(r.ts).toLocaleString('id-ID'), [DAY]: day(r.ts) }));
  const initial = lastWeek(), rows = await load(initial);
  grid(page('Log aktivitas'), rows, col('id:No,ts:Waktu,type:Jenis,sku:SKU,name:Nama,from:Dari,to:Ke,qty:Jumlah,ref:Dokumen,note:Catatan,actor:Akun,via:Lewat,reverses:Membatalkan'),
    { name: 'log-stok', date: r => r[DAY], initial, fetch: load, onRow: r => r.type !== 'batal' && ask(`Batalkan transaksi ${r.id}?`, [{ k: 'note', label: 'Alasan', req: true }], async v => { await rpc('stock.reverse', { id: r.id, note: v.note }); log(); }) });
}

async function audit() {
  const load = async range => (await rpc('log.audit', { ...serverRange(range), limit: 2000 })).map(r => {
    const changed = Object.keys(r.after || r.before).filter(k => JSON.stringify(r.before?.[k]) !== JSON.stringify(r.after?.[k]));
    return { ...r, ts: new Date(r.ts).toLocaleString('id-ID'), [DAY]: day(r.ts), detail: changed.map(k => r.before && r.after ? `${k}: ${JSON.stringify(r.before[k])} → ${JSON.stringify(r.after[k])}` : k).join('; ').slice(0, 300) };
  });
  const initial = lastWeek();
  grid(page('Log aktivitas'), await load(initial), col('ts:Waktu,actor:Akun,via:Lewat,tbl:Data,action:Aksi,row_key:Kunci,detail:Perubahan'), { name: 'audit', date: r => r[DAY], initial, fetch: load });
}

const master = (title, entity, fields) => async () => {
  const edit = (r = {}) => ask(`Ubah ${entity === 'members' ? 'anggota' : title.toLowerCase()}`, fields.map(k => {
    const key = k === (entity === 'members' ? 'email' : 'name');
    return { k, value: r[k], req: key, readonly: key && !!r[k], ...(k === 'role' ? { options: ['viewer', 'gudang', 'sales', 'designer', 'admin', 'owner'], req: true } : {}) };
  }),
    async data => { await rpc('master.save', { entity, data: entity === 'members' ? { ...data, active: r.active } : data }); master(title, entity, fields)(); });
  const rules = { email: 'email', phone: 'phone' };
  const inline = { fields: fields.filter(k => k !== (entity === 'members' ? 'email' : 'name')), rules,
    options: { role: ['viewer', 'gudang', 'sales', 'designer', 'admin', 'owner'] },
    // member: role dan active selalu ikut dikirim, server menimpanya
    save: (r, k, v) => rpc('master.save', { entity, data: entity === 'members' ? { email: r.email, name: r.name ?? '', role: r.role, active: r.active, [k]: v } : { name: r.name, [k]: v } }) };
  const add = { rules, fields, required: entity === 'members' ? ['email', 'role'] : ['name'], options: { role: ['viewer', 'gudang', 'sales', 'designer', 'admin', 'owner'] },
    save: async data => { await rpc('master.save', { entity, data }); await master(title, entity, fields)(); } };
  const rows = await rpc('master.list', { entity }), opts = { name: entity, onRow: edit, add, edit: inline };
  if (entity !== 'members') return grid(page(title), rows, col(fields.join(',')), opts);
  const invite = () => ask('Anggota baru', [
    { k: 'email', req: true }, { k: 'name' }, { k: 'role', options: ROLES, value: 'viewer', req: true, hint: 'viewer hanya bisa melihat' },
  ], async data => {
    // master.save menimpa anggota dengan email yang sama, jadi tolak dulu di sini
    if (rows.some(m => m.email.toLowerCase() === data.email.toLowerCase())) throw new Error('Email ini sudah ada di Team.');
    await rpc('master.save', { entity, data });
    await master(title, entity, fields)();
  }, { submit: 'Tambah anggota' });
  browse(page(title, [['+ Anggota', invite, true]]), rows, col(fields.join(',')), opts, el => teamCards(el, rows, { onOpen: edit }));
};

const parseLines = text => text.split('\n').map(s => s.trim()).filter(Boolean).map(s => {
  const [sku, qty, room, price] = s.split(',').map(x => x.trim());
  return { sku, qty: Number(qty), room, price: price ? Number(price) : undefined };
});
function quoteForm(q = {}, lines = [], done = r => (location.hash = '#/quotation/' + r.number)) {
  ask(q.number ? 'Revisi ' + q.number : 'Quotation baru', [
    { k: 'customer', label: 'Customer', value: q.customer, req: true, readonly: !!q.number, wide: true }, { k: 'project', label: 'Proyek', value: q.project }, { k: 'designer', label: 'Designer', value: q.designer },
    { k: 'discount_pct', label: 'Diskon (%)', rule: 'money pct', mode: 'decimal', value: q.discount_pct ?? 0 },
    { k: 'lines', label: 'Daftar barang', req: true, area: true, rows: 8, hint: 'Satu per baris: SKU, jumlah, ruang, harga. Harga kosong = harga lama atau harga jual.', value: lines.map(l => [l.sku, l.qty, l.room || '', l.price || ''].join(', ')).join('\n') }],
    async v => done(await rpc('quote.save', { ...v, number: q.number, design_id: q.design_id, discount_pct: Number(v.discount_pct || 0), lines: parseLines(v.lines || '') })));
}

async function quotation(number) {
  if (!number) {
    const rows = await rpc('quote.list');
    return browse(page('Quotation', [['+ Quotation', () => quoteForm(), true]]), rows,
      col('number:Nomor,rev:Rev,date:Tanggal,customer:Customer,project:Proyek,designer:Designer,status:Status,total:Total:rp,paid:Dibayar:rp'),
      { name: 'quotation', date: r => String(r.date).slice(0, 10), onRow: r => (location.hash = '#/quotation/' + r.number),
        add: { fields: ['customer', 'project', 'designer'], required: ['customer'], unique: false, save: async v => quoteForm(v) } },
      { icon: FILE_ICONS.quotation, date: r => String(r.date).slice(0, 10), tile: r => ({ name: r.number, sub: r.customer, tag: r.status, tip: `${r.project || '–'}\n${rp(r.total)}\nRev ${r.rev} · ${r.date}`, open: () => (location.hash = '#/quotation/' + r.number) }) });
  }
  const q = await rpc('quote.get', { number }), c = q.company;
  const next = { draft: 'disetujui', disetujui: 'terkirim', terkirim: 'deal', deal: 'selesai' }[q.status];
  const setStatus = async status => {
    if (!await popup(`Ubah ${number} menjadi ${status}?`, { ask: true })) return;
    const r = await rpc('quote.status', { number, status });
    if (r.stok_kurang.length) await popup('Status deal. Perlu pesan barang:\n' + r.stok_kurang.join('\n'));
    quotation(number);
  };
  const body = page('Quotation ' + number, [
    ['Cetak / PDF', () => print(), true],
    ...(next ? [['Tandai ' + next, () => setStatus(next)]] : []),
    ...(['draft', 'disetujui', 'terkirim'].includes(q.status) ? [['Revisi', () => quoteForm(q, q.lines, () => quotation(number))]] : []),
    ...(['deal', 'selesai'].includes(q.status) ? [['+ Pembayaran', () => ask('Pembayaran', [{ k: 'amount', label: 'Jumlah', req: true, rule: 'pos', mode: 'decimal', hint: 'Rupiah', wide: true }, { k: 'date', label: 'Tanggal', type: 'date' }, { k: 'ref', label: 'Referensi' }], async v => { await rpc('payment.add', { ...v, number, amount: Number(v.amount) }); quotation(number); })]] : []),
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
    if (id) ask('Batalkan pembayaran', [{ k: 'note', label: 'Alasan', req: true }], async v => { await rpc('payment.reverse', { id, note: v.note }); quotation(number); });
  };
}

// Gudang digambar isometrik: satu gedung per gudang, tinggi mengikuti jumlah unit.
function gudangSvg(whs, items) {
  const data = whs.slice(0, 5).map(w => ({ ...w,
    unit: items.reduce((t, r) => t + Number(r.per_gudang?.[w.code] || 0), 0),
    sku: items.filter(r => Number(r.per_gudang?.[w.code]) > 0).length,
    nilai: items.reduce((t, r) => t + Number(r.per_gudang?.[w.code] || 0) * Number(r.sell_price || 0), 0) }));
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
    const ty = cy - 52 - h - 56;
    return `<g><title>${esc(d.name)}: ${fmt(d.unit)} unit, ${d.sku} SKU, ${rp(d.nilai)}</title><ellipse cx="${cx}" cy="${cy + 14}" rx="112" ry="40" fill="#2563eb" opacity=".07"/>
      ${face([[-65, 40, 0], [65, 40, 0], [65, 40, h], [-65, 40, h]], '#27324a')}${face([[65, -40, 0], [65, 40, 0], [65, 40, h], [65, -40, h]], '#202a40')}
      ${face([[-65, -40, h], [65, -40, h], [65, 40, h], [-65, 40, h]], '#333f5c')}${roof}${doors}${strip}
      <rect x="${cx - 82}" y="${ty}" width="164" height="56" rx="10" fill="var(--muted-bg)" stroke="var(--line)"/>
      <text class="wname" x="${cx}" y="${ty + 17}" text-anchor="middle" font-size="12.5" font-weight="600" fill="var(--ink)">${esc(String(d.name || d.code).slice(0, 20))}</text>
      <text x="${cx}" y="${ty + 32}" text-anchor="middle" font-size="11" fill="var(--mut)">${fmt(d.unit)} unit, ${d.sku} SKU</text>
      <text x="${cx}" y="${ty + 48}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ok)">${rp(d.nilai)}</text></g>`;
  }).join('');
  const grid = Array.from({ length: 14 }, (_, i) => `<path d="M${i * 130 - 600} 0l600 346M${i * 130} 0l-600 346"/>`).join('');
  return `<svg viewBox="0 0 ${W} 330" role="img" aria-label="Isi tiap gudang"><g stroke="#2563eb" stroke-opacity=".07">${grid}</g>${roads}${blocks}</svg>`;
}

const STATUS = [['draft', '#8a94a8'], ['disetujui', 'var(--c3)'], ['terkirim', 'var(--c1)'], ['deal', 'var(--c5)'], ['selesai', 'var(--c4)']];

let dashYear = new Date().getFullYear(); // tahun yang sedang dilihat di dashboard
async function dashboard() {
  const [d, items, whs, quotes] = await Promise.all([rpc('dashboard'), rpc('items.list'), rpc('master.list', { entity: 'warehouses' }), rpc('quote.list')]);
  const tasks = await rpc('task.list').catch(() => []); // database lama tanpa migrasi 0002
  const card = (t, v, cls = '') => `<div class="card kpi ${cls}"><small>${t}</small><b>${v}</b></div>`;
  const box = (title, html) => `<section class="card"><h2>${title}</h2>${html}</section>`;
  const body = page('Dashboard', d.sku ? [] : [['Muat data contoh (bisa dicoba)', muatContoh, true]]);

  // penjualan dan piutang disaring per tahun (tanggal quotation); stok selalu kondisi saat ini
  const dates = quotes.map(q => Number(String(q.date).slice(0, 4))), now = new Date().getFullYear();
  const first = Math.min(2026, now, ...dates), last = Math.max(now + 2, ...dates);
  const select = document.createElement('label');
  select.className = 'yearpick';
  select.innerHTML = `Tahun <select>${Array.from({ length: last - first + 1 }, (_, i) => first + i).map(y => `<option ${y === dashYear ? 'selected' : ''}>${y}</option>`).join('')}</select>`;
  select.querySelector('select').onchange = e => { dashYear = Number(e.target.value); dashboard().catch(err => popup(err.message, { title: 'Gagal' })); };
  $('#act').prepend(select);
  const yearly = quotes.filter(q => String(q.date).startsWith(`${dashYear}-`));
  const perStatus = STATUS.map(([status]) => { const list = yearly.filter(q => q.status === status); return { status, jumlah: list.length, nilai: list.reduce((t, q) => t + Number(q.total), 0) }; });
  const piutang = yearly.filter(q => ['deal', 'selesai'].includes(q.status)).reduce((t, q) => t + Number(q.total) - Number(q.paid), 0);

  const top = Math.max(1, ...perStatus.map(r => r.nilai));
  const pipe = STATUS.map(([st, color]) => {
    const r = perStatus.find(x => x.status === st);
    return `<div class="pipe"><span>${st}</span><div class="track"><i style="width:${100 * r.nilai / top}%;background:${color}"></i></div><span>${r.jumlah} quo<br>${rp(r.nilai)}</span></div>`;
  }).join('');

  const groups = Object.entries(Object.groupBy(items, r => r.grp || 'Lainnya')).sort((a, b) => b[1].length - a[1].length).slice(0, 4);
  const rings = groups.map(([g, rows], i) => {
    const ok = rows.filter(r => r.status === 'aman').length, pct = Math.round(100 * ok / rows.length);
    return `<div class="ring"><i style="background:conic-gradient(var(--c${i + 1}) ${pct}%, var(--muted-bg) 0)">${pct}%</i><small>${esc(g)}<br>${ok} dari ${rows.length} aman</small></div>`;
  }).join('');

  body.innerHTML = `<div class="card hero"><div class="hero-head"><h2>Isi gudang</h2><p>Total nilai barang (harga jual) <b>${rp(items.reduce((t, r) => t + Number(r.on_hand || 0) * Number(r.sell_price || 0), 0))}</b>${d.sku_tanpa_harga ? ` <small>${d.sku_tanpa_harga} SKU tanpa harga belum terhitung</small>` : ''}</p></div>${gudangSvg(whs, items)}</div>
    ${tasks.length ? `<div class="projects">${projectBars(tasks)}</div>` : ''}
    <div class="kpis">${card('Jumlah SKU', fmt(d.sku))}${card('Habis', d.habis, d.habis ? 'alert' : '')}${card('Menipis', d.menipis, d.menipis ? 'caution' : '')}${card('SKU tanpa harga', d.sku_tanpa_harga)}${card('Nilai stok (harga jual)', rp(d.nilai_stok_jual), 'money')}${d.nilai_stok_modal != null ? card('Nilai stok (modal)', rp(d.nilai_stok_modal), 'money') : ''}${card(`Piutang ${dashYear}`, rp(piutang), 'money')}</div>
    <div class="split">${box(`Quotation per status ${dashYear}`, pipe)}${box('Kesehatan stok per grup', rings ? `<div class="rings">${rings}</div>` : '<p class="empty">Belum ada barang.</p>')}</div>
    ${box(`Omset vs profit ${dashYear}`, '<div id="o"></div>')}`;
  main.onclick = e => {
    const project = e.target.closest('.proj')?.dataset.project;
    if (project) { projectFilter = project; location.hash = '#/proyek'; }
  };
  omsetChart($('#o'), monthly(quotes, new Date(dashYear, 11, 1))); // Januari sampai Desember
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
  const act = fn => fn().then(proyek).catch(e => popup(e.message, { title: 'Gagal' }));
  const edit = (t = {}) => {
    ask(t.id ? 'Ubah tugas' : 'Tugas baru', [
      { k: 'title', label: 'Judul tugas', value: t.title, req: true, wide: true },
      { k: 'project', label: 'Proyek', value: t.project || projectFilter, req: true },
      { k: 'status', label: 'Status', options: COLS.map(c => c[0]), value: t.status || 'todo' },
      { k: 'assignee', label: 'Penanggung jawab', value: t.assignee },
      { k: 'due', label: 'Tenggat', type: 'date', value: t.due },
      { k: 'tags', label: 'Label', hint: 'Pisahkan dengan koma', value: t.tags, wide: true },
      { k: 'checklist', label: 'Checklist', area: true, rows: 5, hint: 'Satu per baris, awali [x] bila selesai', value: (t.checklist || []).map(c => (c.done ? '[x] ' : '') + c.t).join('\n') },
      { k: 'note', label: 'Catatan', value: t.note },
    ], async v => {
      const checklist = (v.checklist || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => ({ t: s.replace(/^\[x\]\s*/i, ''), done: /^\[x\]/i.test(s) }));
      await rpc('task.save', { id: t.id, project: '', title: '', assignee: '', due: '', tags: '', note: '', ...v, checklist });
      proyek();
    });
    if (!t.id) return;
    const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Hapus tugas'; del.className = 'danger';
    del.onclick = async () => { if (await popup(`Hapus tugas "${t.title}"?`, { ask: true })) { dlg.close(); act(() => rpc('task.delete', { id: t.id })); } };
    $('.bar', dlg).append(del);
  };
  const body = page('Task', [['+ Tugas', () => edit(), true]]);
  const today = new Date().toLocaleDateString('sv');
  const shown = all.filter(t => !projectFilter || t.project === projectFilter);
  const cardHtml = t => `<article class="task t${tint(t.project)}" tabindex="0" data-id="${t.id}">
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
  const board = $('.board', body), rank = id => all.findIndex(t => t.id === id); // urutan dari server: tenggat, lalu id
  if (board) dragCards(board, { compare: (a, b) => rank(a) - rank(b), drop: (id, status) => act(() => rpc('task.save', { id, status })) });
  $('.proj[data-project="' + CSS.escape(projectFilter) + '"]', body)?.classList.add('on');
}

async function muatContoh() {
  if (!await popup('Isi database dengan barang, denah, dan quotation CONTOH (harga karangan)?', { ask: true })) return;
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
  const body = page('Pengaturan', [['Ubah', () => ask('Pengaturan quotation', [{ k: 'company', label: 'Nama perusahaan', value: s.company, req: true, wide: true }, { k: 'address', value: s.address }, { k: 'phone', value: s.phone }, { k: 'tax_pct', label: 'Pajak (%)', rule: 'money pct keep', mode: 'decimal', value: s.tax_pct }, { k: 'terms', label: 'Syarat', area: true, value: s.terms }], async data => { await rpc('settings.save', { data }); pengaturan(); }), true]]);
  body.innerHTML = `<div class="card">${Object.entries(s).map(([k, v]) => `<p><small>${esc(k)}</small><br>${esc(v) || '–'}</p>`).join('')}</div>`
    + `<div class="card lang-card"><p><small>Bahasa / Language</small></p><div class="lang" role="group" aria-label="Bahasa / Language">${[['id', 'Indonesia'], ['en', 'English']].map(([k, name]) => `<button type="button" data-lang="${k}" aria-pressed="${k === lang}">${name}</button>`).join('')}</div></div>`;
  for (const b of body.querySelectorAll('[data-lang]')) b.onclick = () => b.dataset.lang !== lang && setLang(b.dataset.lang);
}

// ---- denah ----
async function denah(id) {
  if (!id) {
    const rows = await rpc('design.list');
    return browse(page('Denah', [['+ Denah baru', () => ask('Denah baru', [{ k: 'name', label: 'Nama denah', req: true }, { k: 'customer', label: 'Customer', wide: true }], async v => {
      const r = await rpc('design.save', { ...v, design: { rooms: [], items: [] } }); location.hash = '#/denah/' + r.id;
    }), true]]), rows, col('name:Nama,customer:Customer,rev:Rev,updated_by:Diubah oleh'), { name: 'denah', onRow: r => (location.hash = '#/denah/' + r.id),
      edit: { fields: ['name', 'customer'], rules: { name: 'req', customer: 'keep' }, save: async (r, k, v) => {
        const d = await rpc('design.get', { id: r.id });
        r.rev = (await rpc('design.save', { id: r.id, rev: d.rev, design: d.data, [k]: v })).rev;
      } }, add: { fields: ['name', 'customer'], required: ['name'], unique: false,
      save: async v => { const r = await rpc('design.save', { ...v, design: { rooms: [], items: [] } }); location.hash = '#/denah/' + r.id; } } },
      { icon: FILE_ICONS.denah, tile: r => ({ name: r.name, sub: r.customer || '–', tip: `Rev ${r.rev}\nDiubah oleh ${r.updated_by || '–'}`, open: () => (location.hash = '#/denah/' + r.id) }) });
  }
  const d = await rpc('design.get', { id: Number(id) });
  const items = await rpc('items.list');
  await editor({
    el: page(`Denah: ${d.name}`), design: d, items, esc, rp, fmt, ask,
    check: lines => rpc('quote.check', { lines }),
    save: async () => { d.rev = (await rpc('design.save', { id: d.id, rev: d.rev, design: d.data })).rev; },
    quote: async lines => {
      // tawarkan aksesoris wajib (mis. driver) yang belum ada di denah
      const extra = {};
      for (const l of lines) for (const sku of items.find(i => i.sku === l.sku)?.butuh || []) extra[sku] = (extra[sku] || 0) + l.qty;
      for (const l of lines) if (extra[l.sku]) extra[l.sku] -= l.qty;
      const add = Object.entries(extra).filter(([, qty]) => qty > 0).map(([sku, qty]) => ({ sku, qty, room: 'Aksesoris' }));
      const yes = add.length && await popup('Tambahkan aksesoris wajib?\n' + add.map(a => `${a.qty} x ${a.sku}`).join('\n'), { ask: true });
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
  po: 'M3 4h2l2.5 11h10l2-8H6M9 20a1 1 0 100-2 1 1 0 000 2zM17 20a1 1 0 100-2 1 1 0 000 2z',
  opname: 'M9 4h6v3H9zM9 5H5v16h14V5h-4M8.5 14l2.5 2.5 4.5-5',
  inventory: 'M3 8l9-5 9 5v13H3zM7 21v-9h10v9M7 16h10',
  chevron: 'M6 9l6 6 6-6',
  folder: 'M3 6h6l2 3h10v11H3z',
  pengaturan: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
};
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;

// ---- navigasi ----
const inv = inventory({ rpc, page, grid, browse, col, ask, popup, rp, esc, $ });
const PAGES = {
  po: ['Purchase order', inv.po], opname: ['Stok opname', inv.opname],
  dashboard: ['Dashboard', dashboard], proyek: ['Task', proyek], stok: ['Stok', stok], log: ['Stok', log], denah: ['Denah 2D/3D', denah], quotation: ['Quotation', quotation],
  vendor: ['Vendor', master('Vendor', 'vendors', ['name', 'country', 'contact', 'email', 'phone', 'notes'])],
  customer: ['Customer', master('Customer', 'customers', ['name', 'address', 'contact', 'email', 'phone', 'notes'])],
  team: ['Team', master('Team', 'members', ['email', 'name', 'role'])],
  aktivitas: ['User', audit], pengaturan: ['Pengaturan', pengaturan],
};
// halaman yang digabung: satu menu, dua tabel yang dipilih lewat sakelar di atas
const PAIRS = [['log', 'aktivitas'], ['vendor', 'customer']];
const MENU = { log: 'Log aktivitas', vendor: 'Vendor & Customer' };
// menu samping; ['Judul', ikon, [halaman]] = kelompok yang bisa dibuka-tutup
const NAV = ['dashboard', ['Proyek', 'folder', ['proyek', 'denah', 'quotation']], ['Inventory', 'inventory', ['stok', 'po', 'opname']], 'vendor', 'team', 'log', 'pengaturan'];
function drawNav(name) {
  const here = k => k === name || PAIRS.some(p => p[0] === k && p[1] === name);
  const link = k => `<a href="#/${k}" class="${here(k) ? 'on' : ''}" ${here(k) ? 'aria-current="page"' : ''}>${icon(k)}${MENU[k] || PAGES[k][0]}</a>`;
  $('#nav').innerHTML = `<div class="brand">${icon('brand')}VoltCraft</div>` + NAV.map(item => {
    if (typeof item === 'string') return link(item);
    const [title, glyph, keys] = item, shown = keys.some(here) || localStorage.getItem('vc_nav_' + glyph) !== 'tutup';
    return `<div class="group"><button type="button" data-group="${glyph}" class="${keys.some(here) ? 'in' : ''}" aria-expanded="${shown}">${icon(glyph)}<span>${title}</span>${icon('chevron')}</button><div class="items" ${shown ? '' : 'hidden'}>${keys.map(link).join('')}</div></div>`;
  }).join('') + `<small class="version">VoltCraft v${VERSION}</small>`;
  for (const toggle of $('#nav').querySelectorAll('.group > button')) toggle.onclick = () => {
    const show = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', show);
    toggle.nextElementSibling.hidden = !show;
    localStorage.setItem('vc_nav_' + toggle.dataset.group, show ? 'buka' : 'tutup');
  };
}
async function route() {
  const [, name = 'dashboard', arg] = location.hash.split('/');
  const [, fn] = PAGES[name] || PAGES.dashboard;
  drawNav(name);
  main.onclick = main.oninput = main.onkeydown = null;
  if (dlg.classList.contains('side')) dlg.close();
  // setiap pindah halaman: penanda memuat selama data diambil, lalu isinya muncul perlahan
  const here = location.hash;
  main.classList.remove('fade');
  main.innerHTML = '<div class="loading" role="status"><i aria-hidden="true"></i>Memuat…</div>';
  try { await fn(arg && decodeURIComponent(arg)); }
  catch (e) { main.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  // sudah pindah lagi selagi memuat: gambar ulang halaman yang sekarang, jangan biarkan yang lama menimpanya
  if (location.hash !== here) return route();
  void main.offsetWidth;
  main.classList.add('fade');
}
addEventListener('hashchange', route);
if (cfg.mode === 'supabase' && !cfg.url) main.textContent = 'Isi web/config.js dengan URL dan anon key Supabase.';
else if (cfg.mode === 'supabase' && !token) login();
else route();
