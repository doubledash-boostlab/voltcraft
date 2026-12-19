// Logika tabel tanpa DOM: teks sel, saring, urut, kelompokkan, halaman.
import { fmt, rp } from './format.js';

export const columns = s => s.split(',').map(x => { const [k, t, m] = x.split(':'); return { k, t: t || k, money: m === 'rp' }; });
export const cellText = (r, c) => { const v = r[c.k]; return v == null ? '' : typeof v === 'object' ? Object.entries(v).map(([a, b]) => `${a}:${b}`).join(' ') : String(v); };
export const cellLabel = (r, c) => c.money ? rp(r[c.k]) : typeof r[c.k] === 'number' ? fmt(r[c.k]) : cellText(r, c);

// nilai satu sel di daftar filter (waktu diringkas per hari)
export const filterValue = (r, c) => (c.k === 'ts' ? cellLabel(r, c).split(',')[0] : cellLabel(r, c)) || '(kosong)';
// filters[kolom] = Set nilai yang dicentang; kolom tanpa filter lolos semua
export const matches = (r, cols, filters) => cols.every(c => !filters[c.k] || filters[c.k].has(filterValue(r, c)));
// seperti Excel: daftar nilai satu kolom mengikuti filter kolom lain
export const filterValues = (rows, cols, filters, col) => [...new Set(rows.filter(r => matches(r, cols.filter(c => c !== col), filters)).map(r => filterValue(r, col)))]
  .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));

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
