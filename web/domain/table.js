// Logika tabel tanpa DOM: teks sel, saring, urut, kelompokkan, halaman.
import { fmt, rp } from './format.js';

export const columns = s => s.split(',').map(x => { const [k, t, m] = x.split(':'); return { k, t: t || k, money: m === 'rp' }; });
export const cellText = (r, c) => { const v = r[c.k]; return v == null ? '' : typeof v === 'object' ? Object.entries(v).map(([a, b]) => `${a}:${b}`).join(' ') : String(v); };
export const cellLabel = (r, c) => c.money ? rp(r[c.k]) : typeof r[c.k] === 'number' ? fmt(r[c.k]) : cellText(r, c);

// pilihan dari dropdown cocok persis ("1" tidak ikut menampilkan "10"); ketikan bebas cocok sebagian
export const matches = (r, cols, filters, known) => cols.every(c => {
  const f = filters[c.k];
  if (!f) return true;
  const v = cellLabel(r, c).toLowerCase();
  return c.k !== 'ts' && known[c.k].has(f) ? v === f : v.includes(f) || cellText(r, c).toLowerCase().includes(f);
});

export const sortRows = (rows, sort, dir) => !sort ? rows
  : [...rows].sort((a, b) => dir * (typeof a[sort.k] === 'number' ? a[sort.k] - b[sort.k] : cellText(a, sort).localeCompare(cellText(b, sort), 'id', { numeric: true })));

const groupValue = (r, group) => { const v = group.money ? rp(r[group.k]) : cellText(r, group); return (group.k === 'ts' ? v.split(',')[0] : v) || '(kosong)'; };

// Susunan baris yang tampil. Dengan group: satu baris induk per nilai, rinciannya hanya bila dibuka.
export function listRows(rows, group, opened, sort, dir) {
  if (!group) return { shown: rows, groups: 0, list: rows.map((r, i) => ({ r, n: i + 1 })) };
  const map = new Map();
  for (const r of rows) { const v = groupValue(r, group); if (!map.has(v)) map.set(v, []); map.get(v).push(r); }
  const keys = [...map.keys()].sort((a, b) => (sort?.k === group.k ? dir : 1) * a.localeCompare(b, 'id', { numeric: true }));
  return { shown: keys.flatMap(k => map.get(k)), groups: keys.length,
    list: keys.flatMap(k => [{ g: k, n: map.get(k).length }, ...(opened.has(k) ? map.get(k).map((r, i) => ({ r, n: i + 1 })) : [])]) };
}

// per = 0 berarti semua baris
export function paginate(list, per, at) {
  const pages = per ? Math.max(1, Math.ceil(list.length / per)) : 1;
  const page = Math.min(pages - 1, Math.max(0, at));
  return { at: page, pages, view: per ? list.slice(page * per, (page + 1) * per) : list };
}
