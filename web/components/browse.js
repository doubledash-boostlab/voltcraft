import { grid } from './grid.js';
import { icons } from './explorer.js';

// sakelar Grid / Tabel; pilihan diingat per halaman
export function browse(el, rows, cols, opts, view) {
  const key = 'vc_view2_' + opts.name; // v2: grid jadi bawaan untuk semua halaman
  const show = mode => {
    localStorage.setItem(key, mode);
    el.innerHTML = `<div class="viewswitch" role="group" aria-label="Tampilan">${[['grid', '▦ Grid'], ['tabel', '☰ Tabel']].map(([k, t]) => `<button data-view="${k}" aria-pressed="${k === mode}">${t}</button>`).join('')}</div><div></div>`;
    for (const b of el.querySelectorAll('[data-view]')) b.onclick = () => show(b.dataset.view);
    if (mode !== 'grid') grid(el.lastElementChild, rows, cols, opts);
    else if (typeof view === 'function') view(el.lastElementChild);
    else icons(el.lastElementChild, rows, view);
  };
  show(localStorage.getItem(key) || 'grid');
}
