// Bantuan: mulai dari mana, fungsi tiap halaman, chat, HP, dan keamanan.
import { main } from '../core/dom.js';
import { VERSION } from '../version.js';
import { page } from '../components/page.js';
import { startTour } from '../components/tour.js';

const START = [
  ['#/vendor', 'Isi data master', 'Vendor, customer, grup, dan brand.'],
  ['#/stok', 'Masukkan barang dan stok', 'Tambah barang di baris paling bawah tabel, lengkap dengan stok awal tiap gudang.'],
  ['#/quotation', 'Buat quotation', 'Langsung dari daftar barang, atau dari denah.'],
  ['#/proyek', 'Pantau pekerjaan', 'Quotation yang deal otomatis menjadi tugas.'],
  ['#/analisa', 'Cari masalah', 'Klik rumus untuk melihat stok menipis, piutang, dan quotation yang menunggu.'],
];
const HELP = [
  ['Ekspor ke Excel dan CSV', 'Di setiap tabel ada tombol Excel dan CSV; isinya mengikuti saringan yang sedang tampil. Tombol Simpan ke sheet mengumpulkan beberapa tampilan, lalu Unduh sheet menjadikannya satu file Excel. Halaman Analisa bisa mengunduh semua data sekaligus.'],
  ['Chat di web', 'Ketuk tab Wirely di tepi kanan. Titik hijau berarti tersambung. Bisa diketik atau bicara. Perubahan data baru jalan sesudah tombol Setujui ditekan.'],
  ['Di Claude Code atau Codex', 'Cukup tulis permintaanmu: cek stok, buat quotation, audit bulan ini, buat laporan Excel, susun presentasi penjualan, atau saran penjualan.'],
  ['Dari HP', 'Di komputer jalankan wirely hp, lalu unggah wirely-hp.zip di claude.ai, Settings, Capabilities, Skills, dan aktifkan konektor Supabase. Di HP cukup minta, misalnya: laporan stok ke Excel.'],
  ['Keamanan', 'Web hanya bisa dibuka dari komputer ini. Password database tersimpan tersandi. Setiap perubahan tercatat di log dan tidak bisa dihapus. Jangan pernah mengetik password atau kunci di chat.'],
];

export async function bantuan() {
  const body = page('Bantuan', [['Putar tutorial', startTour, true]]);
  body.innerHTML = `<section class="card"><h2>Mulai dari mana</h2><ol class="steps">${START.map(([href, title, text]) => `<li><a href="${href}"><b>${title}</b></a><span>${text}</span></li>`).join('')}</ol></section>
    <section class="card help"><h2>Cara pakai</h2>${HELP.map(([title, text]) => `<details><summary>${title}</summary><p>${text}</p></details>`).join('')}</section>
    <p class="lead">Wirely v${VERSION}. Tim pengembang dan sistem ada di <a href="#/pengaturan">Pengaturan, bagian Tentang</a>.</p>`;
  main.onclick = null;
}
