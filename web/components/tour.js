// Tur pengenalan menu: satu bagian disorot, penjelasannya di kartu. Muncul sekali; diulang dari Pengaturan.
// Selektor kedua dipakai di layar HP, tempat judul kelompok menu disembunyikan.
const STEPS = [
  [null, 'Selamat datang di Wirely', 'Urutan kerja awal: isi data master, catat stok, buat denah atau quotation, lalu pantau tugasnya. Tur ini menunjukkan letaknya.'],
  ['#nav a[href="#/dashboard"]', 'Dashboard', 'Ringkasan isi gudang, omset, profit, dan barang yang menipis.'],
  ['#nav a[href="#/analisa"]', 'Analisa', 'Klik rumus untuk menemukan masalah, lihat saran penjualan, dan unduh Excel.'],
  ['#nav [data-group="master"], #nav a[href="#/vendor"]', 'Data', 'Mulai dari sini: vendor, customer, grup, dan brand.'],
  ['#nav [data-group="inventory"], #nav a[href="#/stok"]', 'Inventory', 'Barang dan stok tiap gudang, order ke vendor, dan hitung fisik (stok opname).'],
  ['#nav [data-group="folder"], #nav a[href="#/proyek"]', 'Proyek', 'Denah 2D dan 3D, quotation, dan papan tugas pemasangan.'],
  ['#nav a[href="#/team"]', 'Team', 'Tambah anggota dan atur hak aksesnya.'],
  ['#nav a[href="#/log"]', 'Log aktivitas', 'Siapa mengubah apa, dan kapan.'],
  ['#nav a[href="#/pengaturan"]', 'Pengaturan', 'Data perusahaan, pajak, bahasa, tema, dan sambungan database. Tur ini bisa diulang dari sini.'],
  ['#nav a[href="#/bantuan"]', 'Bantuan', 'Mulai dari mana, cara pakai tiap fitur, dan cara memakai dari HP.'],
  ['#chat-open', 'Chat', 'Tanya stok atau minta quotation dengan mengetik atau bicara.'],
];

const visible = selector => selector && [...document.querySelectorAll(selector)].find(el => el.getClientRects().length);

export function startTour() {
  if (document.querySelector('.tour')) return;
  localStorage.setItem('vc_tour', 'sudah');
  // bagian yang tidak ada (mis. web tanpa chat) dilewati
  const steps = STEPS.filter(([selector]) => !selector || visible(selector));
  const card = document.createElement('dialog'), spot = document.createElement('div');
  card.className = 'tour'; spot.className = 'tour-spot';
  document.body.append(spot, card);
  let at = 0;
  const place = () => {
    const [selector] = steps[at], target = visible(selector);
    target?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const r = target?.getBoundingClientRect();
    // tanpa sasaran: sorotan mengecil di tengah, layar tetap digelapkan
    Object.assign(spot.style, r ? { left: `${r.left - 4}px`, top: `${r.top - 4}px`, width: `${r.width + 8}px`, height: `${r.height + 8}px` } : { left: '50%', top: '50%', width: '0px', height: '0px' });
    const { offsetWidth: w, offsetHeight: h } = card, fit = (v, max) => Math.max(12, Math.min(v, max - 12));
    let x = (innerWidth - w) / 2, y = (innerHeight - h) / 2;
    if (r) {
      // di samping sasaran; kalau tidak muat (HP), di bawah atau di atasnya
      if (r.right + 16 + w < innerWidth) { x = r.right + 16; y = r.top - 8; }
      else { x = r.left + r.width / 2 - w / 2; y = r.bottom + 16 + h < innerHeight ? r.bottom + 16 : r.top - h - 16; }
    }
    card.style.left = `${fit(x, innerWidth - w)}px`;
    card.style.top = `${fit(y, innerHeight - h)}px`;
  };
  const draw = () => {
    const [, title, text] = steps[at], last = at === steps.length - 1;
    card.innerHTML = `<h2>${title}</h2><p>${text}</p><footer><small>${at + 1} / ${steps.length}</small>
      ${last ? '' : '<button type="button" data-go="skip">Lewati</button>'}${at ? '<button type="button" data-go="back">Kembali</button>' : ''}<button type="button" class="primary" data-go="next">${last ? 'Selesai' : 'Lanjut'}</button></footer>`;
    place();
    card.querySelector('.primary').focus();
  };
  const end = () => { card.close(); card.remove(); spot.remove(); removeEventListener('resize', place); };
  card.onclick = e => {
    const go = e.target.closest('[data-go]')?.dataset.go;
    if (go === 'skip' || (go === 'next' && at === steps.length - 1)) return end();
    if (go) { at += go === 'next' ? 1 : -1; draw(); }
  };
  card.oncancel = end; // tombol Esc
  addEventListener('resize', place);
  card.showModal();
  draw();
}
