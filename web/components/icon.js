// ikon garis 24x24 untuk sidebar
const ICONS = {
  grup: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  brand_item: 'M3 3h8l10 10-8 8L3 11zM7.5 7.5h.01',
  master: 'M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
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
export const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[k]}"/></svg>`;
