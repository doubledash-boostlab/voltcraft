# Fitur Wirely / Features

## Apa saja yang bisa dilakukan

| Fitur | Web | Chat (contoh) |
|---|---|---|
| Stok per gudang, masuk, keluar, mutasi, koreksi | Ya | `cek stok saklar`, `pindahkan 5 SKU ke gudang BALI` |
| Data barang, vendor, customer, grup, brand, team | Ya | `tambah customer Pak Budi` |
| Import Excel/CSV | – | `import file ini` |
| Purchase order | Ya | `order barang yang menipis` |
| Stok opname | Ya | `opname gudang SBY` |
| Quotation langsung atau dari denah, revisi, PDF | Ya | `buatkan quo untuk Pak Budi` |
| Status deal, hold, keluarkan barang, pembayaran | Ya | `keluarkan barang untuk Q2612-007` |
| Denah 2D/3D | Ya | `taruh 6 downlight di ruang tamu` |
| Tugas proyek | Ya | `progres proyek sampai mana?` |
| Dashboard omset, profit, piutang | Ya | `omset dan profit bulan ini` |
| Rekap yang belum beres | – | `ada yang kelewat?` |
| Laporan stok harian dan status quotation | daftar log | `laporan stok harian tanggal 1 sampai 5` |
| Audit kesalahan pencatatan | – | `audit stok minggu ini` |
| Stok tipis dan barang paling laku | Stok tipis | `barang paling laku bulan ini` |
| Rekomendasi dari proyek serupa | – | `buat quo seperti proyek Rumah Budi` |
| Log siapa mengubah apa, dengan detail | Ya | `siapa yang mengubah harga?` |
| Analisa (rumus siap klik) dan saran penjualan | Ya | `audit`, `saran penjualan` |
| Presentasi dari data | – | `buat presentasi penjualan` |
| Export Excel dan CSV | Ya | `export stok ke Excel` |
| Chat dari HP (pemilik, lewat konektor Supabase) | – | `wirely cek stok` |
| Denah dari HP: lihat, buat, unduh (pemilik) | – | `lihat denah Rumah Budi` |
| Halaman buatan sendiri di library Claude (pemilik, baca saja) | contoh: stok dan quotation | `buatkan halaman stok yang menipis` |

Sebagian data (modal, fee, profit, log akun) hanya terlihat oleh owner/admin.

## Riwayat versi

| Versi | Perubahan |
|---|---|
| 0.6.0 | Analisa dan saran penjualan, Excel/CSV/sheet, Bantuan, skill audit, laporan, presentasi ([rincian](../CHANGELOG.md)) |
| 0.5.0 | Pengaturan Awal di browser tanpa terminal, logo baru ([rincian](../CHANGELOG.md)) |
| 0.4.0 | Server Rust jadi satu program, chat di dalam web; Denah dari chat HP: lihat, buat dari foto, unduh SVG dan Excel; paket skill HP lewat `npm run hp` ([rincian](../CHANGELOG.md)) |
| 0.3.17 | 20 avatar anggota sesuai peran kerja, perbaikan penyimpanan password di Windows ([rincian](../CHANGELOG.md)) |
| 0.3.16 | Penyimpanan password di Windows diperketat dan diuji otomatis ([rincian](../CHANGELOG.md)) |
| 0.3.15 | Perbaikan keamanan penyimpanan password ([rincian](../CHANGELOG.md)) |
| 0.3.14 | Pengaturan baru, tema terang/gelap, data per halaman, password di brankas sistem, log terkunci ([rincian](../CHANGELOG.md)) |
| 0.3.13 | Kawasan gudang 3D dengan truk bergerak, ikon tombol, halaman Pengaturan baru, footer, motif menu |
| 0.3.12 | Nama baru Wirely (dulu VoltCraft), tampilan baru, ornamen menu |
| 0.3.11 | Halaman sendiri di library Claude, menu HP satu baris, perbaikan nomor quotation di atas 999 |
| 0.3.10 | Laporan stok harian, audit, barang paling laku, rekomendasi proyek serupa, daftar fitur |
| 0.3.9 | Skill dilengkapi, rekap yang belum beres, skill untuk HP |
| 0.3.8 | Pemakaian bersama: asal perubahan di log, muat ulang, revisi tidak saling menimpa, detail log |
| 0.3.7 | Quotation langsung atau dari denah, keluarkan barang langsung |
| 0.3.6 | Perbaikan cek stok proyek dan revisi quotation lewat chat |
| 0.3.5 | Filter tabel seperti Excel, pilih lantai, tugas otomatis saat deal |
| 0.3.4 | Hold, pengeluaran stok per gudang, order terkait proyek |
| 0.3.3 | Fee desain, fee testcom, profit bersih |
| 0.3.2 | Log aktivitas sebagai timeline dengan rentang tanggal |
| 0.3.1 | Menu Master Data |
| 0.3.0 | Order, opname, dan vendor di chat, laporan Excel, Supabase |
