import { xlsx } from '../xlsx.js';

export const download = (name, rows) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([xlsx(rows)]));
  a.download = name + '.xlsx'; a.click(); URL.revokeObjectURL(a.href);
};
