// Popup filter satu kolom seperti Excel: urutkan, cari, centang nilai. Memakai popover bawaan browser
// (klik di luar atau Esc menutupnya).
import { esc } from '../domain/format.js';

// selected: Set nilai yang tampil (kosong = semua). apply(Set | undefined), sort(1 | -1).
export function columnFilter(host, button, { title, values, selected, apply, sort }) {
  host.querySelector('.colfilter')?.remove();
  const pop = document.createElement('div');
  pop.className = 'colfilter';
  pop.popover = 'auto';
  pop.setAttribute('aria-label', 'Filter ' + title);
  pop.innerHTML = `<button type="button" data-sort="1">Urutkan A → Z</button><button type="button" data-sort="-1">Urutkan Z → A</button>
    <input type="search" placeholder="Cari" aria-label="Cari nilai ${esc(title)}">
    <label class="all"><input type="checkbox" data-all> <b>Pilih semua</b></label>
    <div class="values">${values.map((v, i) => `<label><input type="checkbox" data-i="${i}" ${!selected || selected.has(v) ? 'checked' : ''}> <span>${esc(v)}</span></label>`).join('')}</div>
    <div class="bar"><button type="button" data-clear>Hapus filter</button><button type="button" class="primary" data-ok>Terapkan</button></div>`;
  host.append(pop);
  const boxes = [...pop.querySelectorAll('[data-i]')], all = pop.querySelector('[data-all]'), search = pop.querySelector('[type="search"]');
  const visible = () => boxes.filter(b => !b.parentElement.hidden);
  const state = () => {
    const on = visible().filter(b => b.checked).length;
    all.checked = on > 0 && on === visible().length;
    all.indeterminate = on > 0 && on < visible().length;
    pop.querySelector('[data-ok]').disabled = !on;
  };
  const close = () => { pop.hidePopover(); pop.remove(); };
  // yang dipakai hanya yang terlihat dan dicentang, jadi "cari lalu Enter" langsung menyaring
  const ok = () => {
    const picked = new Set(visible().filter(b => b.checked).map(b => values[b.dataset.i]));
    if (!picked.size) return;
    close();
    apply(picked.size === values.length ? undefined : picked);
  };
  pop.oninput = e => {
    e.stopPropagation();
    if (e.target === search) {
      const q = search.value.toLowerCase();
      for (const b of boxes) { b.parentElement.hidden = !values[b.dataset.i].toLowerCase().includes(q); if (q) b.checked = !b.parentElement.hidden; }
    } else if (e.target === all) for (const b of visible()) b.checked = all.checked;
    state();
  };
  pop.onclick = e => {
    e.stopPropagation();
    if (e.target.dataset.sort) { close(); sort(Number(e.target.dataset.sort)); }
    else if ('clear' in e.target.dataset) { close(); apply(); }
    else if ('ok' in e.target.dataset) ok();
  };
  pop.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); ok(); } };
  pop.showPopover();
  // di bawah tombolnya, tidak keluar layar
  const r = button.getBoundingClientRect();
  pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px';
  pop.style.top = Math.max(8, Math.min(r.bottom + 2, innerHeight - pop.offsetHeight - 8)) + 'px';
  state();
  search.focus();
}
