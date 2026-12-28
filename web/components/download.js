import { xlsx, csv, workbook } from '../xlsx.js';

const save = (file, data, type) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = file; a.click(); URL.revokeObjectURL(a.href);
};
export const download = (name, rows) => save(name + '.xlsx', xlsx(rows));
export const downloadCsv = (name, rows) => save(name + '.csv', csv(rows), 'text/csv;charset=utf-8');
export const downloadBook = (name, sheets) => save(name + '.xlsx', workbook(sheets));

// "sheet" yang disimpan dari berbagai halaman, diunduh sekaligus sebagai satu file Excel
export const kept = [];
export const keepSheet = (name, rows) => {
  const at = kept.findIndex(s => s[0] === name);
  if (at >= 0) kept.splice(at, 1);
  kept.push([name, rows.map(r => ({ ...r }))]);
  return kept.length;
};
