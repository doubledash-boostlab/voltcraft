// Tabel data: saring, urut, kelompokkan, halaman, edit di sel, baris baru, export.
import { $, main } from '../core/dom.js';
import { esc } from '../domain/format.js';
import { cellLabel, matches, filterValues, sortRows, listRows, paginate } from '../domain/table.js';
import { columnFilter } from './column-filter.js';
import { validate } from '../domain/validate.js';
import { cellError } from './cell-error.js';
import { popup } from './popup.js';
import { download, downloadCsv, downloadBook, keepSheet, kept } from './download.js';

// Tabel seperti halaman Database di Fleet: kotak bersudut siku, nomor baris, pilih sel (klik/panah, Ctrl+C), klik ganda atau Enter untuk buka,
// filter per kolom, klik judul untuk urut, export yang sedang tampil.
const PER_PAGE = [5, 10, 20, 50, 100, 0]; // 0 = semua
export function grid(el, rows, cols, { name = 'data', onRow, add, date, edit, initial, fetch: reload } = {}) {
  let sort = null, dir = 1, sel = null, at = 0, view = [];
  const range = { ...initial }, opened = new Set();
  let group = null, per = Number(localStorage.getItem('vc_per') ?? 20); // pilihan berlaku untuk semua tabel
  const filters = {};
  el.innerHTML = `<div class="xsheet"><div class="bar"><button class="xl">Excel</button><button class="csv">CSV</button><button class="keep" title="Simpan tampilan ini sebagai satu sheet">Simpan ke sheet</button><button class="book" hidden></button>${date ? `<label>Dari <input type="date" data-d="from"></label><label>Sampai <input type="date" data-d="to"></label><button class="all">Semua tanggal</button>` : ''}<span class="groupby"><select data-group aria-label="Kelompokkan menurut"><option value="">Kelompokkan</option>${cols.map(c => `<option value="${c.k}">${esc(c.t)}</option>`).join('')}</select></span><span class="count"></span></div><div class="scroll sheet" tabindex="0"><table><thead>
    <tr class="head"><th class="rn">#</th>${cols.map(c => `<th data-k="${c.k}" draggable="true">${esc(c.t)}</th>`).join('')}</tr>
    <tr class="filter"><th class="rn"></th>${cols.map(c => `<th><button type="button" data-f="${c.k}" aria-haspopup="true" aria-label="Filter ${esc(c.t)}">filter</button></th>`).join('')}</tr></thead><tbody></tbody>${add ? `<tfoot><tr class="new"><th class="rn">+</th>${cols.map(c => `<td>${!add.fields.includes(c.k) ? '' : add.options?.[c.k]
      ? `<select data-new="${c.k}" aria-label="${esc(c.t)}">${add.options[c.k].map(o => `<option value="${esc(o)}">${esc(o || 'Pilih ' + c.t)}</option>`).join('')}</select>`
      : `<input data-new="${c.k}" aria-label="${esc(c.t)}" placeholder="${esc(c.t)} baru">`}</td>`).join('')}</tr></tfoot>` : ''}</table></div><div class="pager"><label>Baris per halaman <select data-size>${PER_PAGE.map(n => `<option value="${n}" ${n === per ? 'selected' : ''}>${n || 'Semua'}</option>`).join('')}</select></label><button data-go="-1" aria-label="Halaman sebelumnya">‹</button><span class="at"></span><button data-go="1" aria-label="Halaman berikutnya">›</button></div></div>`;
  let shown = rows;
  const book = () => {
    const b = $('.book', el);
    b.hidden = !kept.length;
    b.textContent = `Unduh ${kept.length} sheet`;
  };
  book();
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
    if (options) input.innerHTML = options.map(o => `<option value="${esc(o)}">${esc(o || '–')}</option>`).join('');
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
      cols.forEach((other, n) => { const cell = tr.cells[n + 1]; if (!cell.classList.contains('editing')) cell.textContent = cellLabel(r, other); });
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
    const sorted = sortRows(rows.filter(r => inRange(r) && matches(r, cols, filters)), sort, dir);
    const built = listRows(sorted, group, opened, sort, dir), groups = built.groups;
    shown = built.shown;
    const paged = paginate(built.list, per, at), pages = paged.pages;
    at = paged.at; view = paged.view;
    $('.count', el).textContent = `${shown.length} baris${group ? ` · ${groups} kelompok` : ''}`;
    $('.pager .at', el).textContent = `Halaman ${at + 1} / ${pages}`;
    $('[data-go="-1"]', el).disabled = at === 0;
    $('[data-go="1"]', el).disabled = at === pages - 1;
    for (const b of el.querySelectorAll('[data-f]')) {
      const picked = filters[b.dataset.f];
      b.textContent = !picked ? 'filter' : picked.size === 1 ? [...picked][0] : `${picked.size} dipilih`;
      b.classList.toggle('on', !!picked);
    }
    for (const th of el.querySelectorAll('th[data-k]')) th.dataset.sort = sort?.k === th.dataset.k ? (dir > 0 ? '▲' : '▼') : '';
    $('tbody', el).innerHTML = view.map(({ r, g, n }) => !r
      ? `<tr class="group" aria-expanded="${opened.has(g)}"><th class="rn"><i class="chev" aria-hidden="true"></i></th><td colspan="${cols.length}"><span>${esc(group.t)}: <b>${esc(g)}</b> <small>${n} baris</small></span></td></tr>`
      : `<tr${group ? ' class="detail"' : ''}><th class="rn">${n}</th>${cols.map(c =>
      `<td class="${typeof r[c.k] === 'number' ? 'num' : ''} ${c.k === 'status' ? esc(r[c.k]) : ''} ${edit?.fields.includes(c.k) && edit.when?.(r) !== false ? 'edit' : ''}">${esc(cellLabel(r, c))}</td>`).join('')}</tr>`).join('');
    sel = null;
    for (const x of box.querySelectorAll('.hl')) x.classList.remove('hl');
  };
  el.oninput = e => {
    const { d } = e.target.dataset;
    if ('size' in e.target.dataset) { per = Number(e.target.value); localStorage.setItem('vc_per', per); at = 0; return draw(); }
    if ('group' in e.target.dataset) return setGroup(e.target.value);
    if (!d) return;
    range[d] = e.target.value;
    at = 0; draw(); refetch();
  };
  el.onclick = e => {
    if (e.target.closest('.editing')) return;
    if (e.target.dataset.f) {
      const col = cols.find(c => c.k === e.target.dataset.f);
      return columnFilter(el, e.target, { title: col.t, values: filterValues(rows, cols, filters, col), selected: filters[col.k],
        apply: picked => { filters[col.k] = picked; at = 0; draw(); }, sort: way => { sort = col; dir = way; at = 0; draw(); } });
    }
    const k = e.target.dataset.k;
    if (k) { dir = sort?.k === k ? -dir : 1; sort = cols.find(c => c.k === k); at = 0; draw(); return; }
    if (e.target.dataset.go) { at += Number(e.target.dataset.go); draw(); box.scrollTop = 0; return; }
    if (e.target.classList.contains('all')) { for (const x of el.querySelectorAll('[data-d]')) x.value = ''; range.from = range.to = ''; at = 0; draw(); refetch(); return; }
    const act = e.target.closest('.xl, .csv, .keep, .book');
    if (act) {
      if (act.classList.contains('xl')) return download(name, shown);
      if (act.classList.contains('csv')) return downloadCsv(name, shown);
      if (act.classList.contains('book')) return downloadBook('wirely-gabungan', kept);
      // isi yang tampil (sesudah disaring) masuk sebagai satu sheet; nama sama ditimpa
      keepSheet(name, shown);
      return book();
    }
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
  // semua tabel setinggi layar: toolbar, judul kolom, dan halaman diam; baris yang digulir
  const fit = () => {
    if (!box.isConnected) return removeEventListener('resize', fit);
    const r = box.getBoundingClientRect(), below = $('#body', main).getBoundingClientRect().bottom - r.bottom;
    box.style.height = box.style.maxHeight = Math.max(280, innerHeight - r.top - scrollY - below - 32) + 'px';
  };
  addEventListener('resize', fit);
  requestAnimationFrame(fit);
}
