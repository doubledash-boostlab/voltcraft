// Riwayat yang terus bertambah (quotation, PO, opname) diambil sebagian dari database: yang terbaru dulu.
export const PAGE = 200;
const size = {};
export const sizeOf = key => size[key] || PAGE;

// tombol di bawah daftar, hanya kalau mungkin masih ada data yang lebih lama
export function older(body, key, rows, reload) {
  if (rows.length < sizeOf(key)) return;
  const box = document.createElement('p');
  box.className = 'older';
  box.innerHTML = `<button type="button">Muat data lebih lama</button> <small></small>`;
  box.querySelector('small').textContent = `Menampilkan ${rows.length} data terbaru. Cari, filter, dan Export hanya mencakup yang sudah dimuat.`;
  box.querySelector('button').onclick = () => { size[key] = sizeOf(key) + PAGE; reload(); };
  body.append(box);
}
