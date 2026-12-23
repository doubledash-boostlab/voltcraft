// 20 avatar sesuai peran kerja: [label, warna, gambar garis 24x24].
export const AVATARS = {
  pemilik: ['Pemilik', '#d97706', 'M4 18h16M4 15l-1-9 5 4 4-6 4 6 5-4-1 9z'],
  admin: ['Admin', '#7c3aed', 'M12 3l8 3v6c0 4.500-3.500 7.500-8 9-4.500-1.500-8-4.500-8-9V6zM9 12l2 2 4-4'],
  manajer: ['Manajer', '#4f46e5', 'M3 8h18v12H3zM9 8V5h6v3M3 13h18M12 12v2'],
  sales: ['Sales', '#0284c7', 'M3 12V4h8l10 10-8 8zM8 9h.01'],
  kasir: ['Kasir', '#0d9488', 'M3 7h18v13H3zM3 7l12-4 2 4M16 13.500h2'],
  keuangan: ['Keuangan', '#15803d', 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6'],
  pembelian: ['Pembelian', '#c2410c', 'M3 4h3l2.500 11h10l2.500-8H7M10 20h.01M18 20h.01'],
  gudang: ['Gudang', '#16a34a', 'M3 21V9l9-5 9 5v12M7 21v-8h10v8M7 17h10'],
  stok: ['Stok', '#2563eb', 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9'],
  opname: ['Opname', '#9333ea', 'M6 5h12v16H6zM9 3h6v4H9zM9 14l2 2 4-4'],
  kurir: ['Pengiriman', '#ea580c', 'M3 6h11v11H3zM14 10h4l3 3v4h-7M7 19.500h.01M17 19.500h.01'],
  proyek: ['Proyek', '#ca8a04', 'M3 17h18v3H3zM5 17a7 7 0 0114 0M10 10.500V6h4v4.500'],
  teknisi: ['Teknisi', '#475569', 'M15 4a5 5 0 00-5 6.500L4 16.500 7.500 20l6-6A5 5 0 0020 9l-3 3-3-1-1-3z'],
  listrik: ['Listrik', '#e11d48', 'M13 3L5 14h6l-1 7 8-11h-6z'],
  instalasi: ['Instalasi', '#0891b2', 'M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4'],
  smarthome: ['Smart home', '#0ea5e9', 'M3 11l9-7 9 7M5 10v10h14V10M9 14a5 5 0 016 0M11 17h2'],
  desain: ['Desain', '#db2777', 'M4 20l4-1L19 8l-3-3L5 16zM13.500 7.500l3 3M4 4h7M4 4v7'],
  arsitek: ['Arsitek', '#6d28d9', 'M4 4h16v16H4zM4 11h8V4M12 20v-5h8'],
  support: ['Support', '#059669', 'M5 14v-3a7 7 0 0114 0v3M4 13h3v5H4zM17 13h3v5h-3zM19 18c0 2-3 3-6 3'],
  qc: ['Testcom / QC', '#65a30d', 'M12 3l2.500 2.200 3.300-.2.800 3.200 2.700 1.900-1.300 3 1.300 3-2.700 1.900-.8 3.200-3.300-.2L12 23l-2.500-2.200-3.300.2-.8-3.200-2.700-1.900 1.300-3-1.300-3 2.700-1.900.8-3.200 3.300.2zM8.500 13l2.500 2.500 4.500-5'],
};
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

// lingkaran avatar; tanpa pilihan: huruf awal seperti biasa
export function avatar(key, fallback) {
  const a = Object.hasOwn(AVATARS, key) ? AVATARS[key] : null;
  return a ? `<span class="avatar pic" style="background:${a[1]}" aria-hidden="true">${svg(a[2])}</span>`
    : `<span class="avatar" aria-hidden="true">${fallback}</span>`;
}

// kolom form berisi pilihan avatar; nilainya disimpan di textarea tersembunyi milik form
export const avatarField = value => ({
  k: 'avatar', label: 'Avatar', value: value || '',
  mount(box, input) {
    const all = [['', ['Huruf awal']], ...Object.entries(AVATARS)];
    box.innerHTML = `<div class="avatars" role="radiogroup" aria-label="Avatar">${all.map(([k, [label, color, d]]) =>
      `<button type="button" role="radio" data-avatar="${k}" aria-checked="${k === input.value}" title="${label}"><i${color ? ` style="background:${color}"` : ''}>${d ? svg(d) : 'Aa'}</i><small>${label}</small></button>`).join('')}</div>`;
    box.onclick = e => {
      const b = e.target.closest('[data-avatar]');
      if (!b) return;
      input.value = b.dataset.avatar;
      for (const x of box.querySelectorAll('[data-avatar]')) x.setAttribute('aria-checked', x === b);
    };
  },
});
