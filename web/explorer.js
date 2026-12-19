// Tampilan ikon ala File Explorer Windows: klik = pilih, klik dua kali atau Enter = buka, panah = pindah,
// klik area kosong = batal pilih. Bisa dicari, diurutkan, dan (bila ada tanggal) disaring per rentang.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const sheet = inner => `<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M4 2h28l12 12v40H4z" fill="#e9edf5"/><path d="M32 2v12h12z" fill="#b9c3d6"/>${inner}</svg>`;
export const FILE_ICONS = {
  denah: sheet('<path d="M11 22h26v24H11zM11 33h13V22M24 46v-8h13" fill="none" stroke="#2563eb" stroke-width="2.5"/>'),
  po: sheet('<path d="M10 24h4l4 16h14l4-12H16" fill="none" stroke="#e8990c" stroke-width="2.5"/><circle cx="21" cy="46" r="2.5" fill="#e8990c"/><circle cx="30" cy="46" r="2.5" fill="#e8990c"/>'),
  opname: sheet('<path d="M12 24h24v24H12z" fill="none" stroke="#8b5cf6" stroke-width="2.5"/><path d="M17 36l5 5 9-10" fill="none" stroke="#8b5cf6" stroke-width="3"/>'),
  quotation: sheet('<path d="M11 24h26M11 31h26M11 38h16" stroke="#8a93a8" stroke-width="2.5"/><rect x="11" y="43" width="26" height="7" fill="#21a366"/>'),
};

export function icons(el, rows, { tile, icon, date }) {
  let query = '', order = 'baru', from = '', to = '';
  el.innerHTML = `<div class="xsheet explorer"><div class="bar"><input type="search" data-q placeholder="Cari" aria-label="Cari">
    <label>Urutkan <select data-order><option value="baru">Terbaru</option><option value="nama">Nama</option></select></label>
    ${date ? '<label>Dari <input type="date" data-from></label><label>Sampai <input type="date" data-to></label>' : ''}</div>
    <div class="tiles" role="listbox" aria-label="Berkas"></div><div class="status" aria-live="polite"></div></div>`;
  const box = el.querySelector('.tiles'), status = el.querySelector('.status');
  let shown = [];
  const count = () => { status.textContent = `${shown.length} item${box.querySelector('[aria-selected=true]') ? '   |   1 item dipilih' : ''}`; };
  const select = b => {
    for (const x of box.children) { x.setAttribute('aria-selected', String(x === b)); x.tabIndex = x === (b || box.firstElementChild) ? 0 : -1; }
    count();
  };
  const draw = () => {
    shown = rows.map(r => ({ r, ...tile(r) })).filter(t => `${t.name} ${t.sub || ''} ${t.tag || ''}`.toLowerCase().includes(query)
      && (!date || ((!from || date(t.r) >= from) && (!to || date(t.r) <= to))));
    if (order === 'nama') shown.sort((a, b) => a.name.localeCompare(b.name, 'id', { numeric: true }));
    box.innerHTML = shown.map(t => `<button type="button" role="option" class="tile" title="${esc(t.tip)}">${icon}<span>${esc(t.name)}</span><small>${esc(t.sub)}</small>${t.tag ? `<small class="${esc(t.tag)}">${esc(t.tag)}</small>` : ''}</button>`).join('')
      || '';
    select(null);
  };
  const open = b => { const t = shown[[...box.children].indexOf(b)]; if (t) t.open(); };
  el.oninput = e => {
    const d = e.target.dataset;
    if ('q' in d) query = e.target.value.toLowerCase();
    else if ('order' in d) order = e.target.value;
    else if ('from' in d) from = e.target.value;
    else if ('to' in d) to = e.target.value;
    draw();
  };
  box.onclick = e => { const b = e.target.closest('.tile'); select(b); b?.focus(); };
  box.ondblclick = e => { const b = e.target.closest('.tile'); if (b) open(b); };
  box.onkeydown = e => {
    const b = e.target.closest('.tile');
    if (!b) return;
    if (e.key === 'Enter') { e.preventDefault(); return open(b); }
    const all = [...box.children], i = all.indexOf(b);
    const perRow = all.filter(x => x.offsetTop === all[0].offsetTop).length;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -perRow, ArrowDown: perRow }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = all[i + step];
    if (next) { select(next); next.focus(); }
  };
  draw();
}
