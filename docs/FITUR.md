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
| Export Excel | Ya | `export stok ke Excel` |
| Chat dari HP (pemilik, lewat konektor Supabase) | – | `wirely cek stok` |
| Halaman buatan sendiri di library Claude (pemilik, baca saja) | contoh: stok dan quotation | `buatkan halaman stok yang menipis` |

Sebagian data (modal, fee, profit, log akun) hanya terlihat oleh owner/admin.

## Riwayat versi / Version history

| Versi / Version | Perubahan | Changes |
|---|---|---|
| Belum dirilis / Unreleased | Merek Wirely by Tatan dan favicon, tema ikut sistem, denah di tema gelap, jarak dan ukuran huruf dirapikan | Wirely by Tatan branding and favicon, follow-system theme, dark floor plans, tidier spacing and type |
| 0.3.17 | 20 avatar anggota sesuai peran kerja, perbaikan penyimpanan password di Windows ([rincian](../CHANGELOG.md)) | 20 member avatars by job role, Windows password storage fix ([details](../CHANGELOG.md)) |
| 0.3.16 | Penyimpanan password di Windows diperketat dan diuji otomatis ([rincian](../CHANGELOG.md)) | Windows password storage tightened and tested automatically ([details](../CHANGELOG.md)) |
| 0.3.15 | Perbaikan keamanan penyimpanan password ([rincian](../CHANGELOG.md)) | Security fixes for password storage ([details](../CHANGELOG.md)) |
| 0.3.14 | Pengaturan baru, tema terang/gelap, data per halaman, password di brankas sistem, log terkunci ([rincian](../CHANGELOG.md)) | New Settings, light/dark theme, paged data, passwords in the system vault, locked log ([details](../CHANGELOG.md)) |
| 0.3.13 | Kawasan gudang 3D dengan truk bergerak, ikon tombol, halaman Pengaturan baru, footer, motif menu | Moving 3D warehouse area with trucks, button icons, new Settings page, footer, menu pattern |
| 0.3.12 | Nama baru Wirely (dulu VoltCraft), tampilan baru, ornamen menu | New name Wirely (formerly VoltCraft), new design, menu ornament |
| 0.3.11 | Halaman sendiri di library Claude, menu HP satu baris, perbaikan nomor quotation di atas 999 | Your own pages in the Claude library, one-line phone menu, fix for quotation numbers above 999 |
| 0.3.10 | Laporan stok harian, audit, barang paling laku, rekomendasi proyek serupa, daftar fitur | Daily stock report, audit, best-selling items, similar-project recommendations, feature list |
| 0.3.9 | Skill dilengkapi, rekap yang belum beres, skill untuk HP | Completed skills, unfinished-items recap, phone skill |
| 0.3.8 | Pemakaian bersama: asal perubahan di log, muat ulang, revisi tidak saling menimpa, detail log | Shared use: change source in the log, reload, revisions no longer overwrite each other, log details |
| 0.3.7 | Quotation langsung atau dari denah, keluarkan barang langsung | Quote directly or from a floor plan, release goods directly |
| 0.3.6 | Perbaikan cek stok proyek dan revisi quotation lewat chat | Fixes for project stock check and quotation revision in chat |
| 0.3.5 | Filter tabel seperti Excel, pilih lantai, tugas otomatis saat deal | Excel-style table filters, floor selection, automatic task on deal |
| 0.3.4 | Hold, pengeluaran stok per gudang, order terkait proyek | Hold, goods release per warehouse, orders linked to projects |
| 0.3.3 | Fee desain, fee testcom, profit bersih | Design fee, testing fee, net profit |
| 0.3.2 | Log aktivitas sebagai timeline dengan rentang tanggal | Activity log as a timeline with a date range |
| 0.3.1 | Menu Master Data | Master data menu |
| 0.3.0 | Order, opname, dan vendor di chat, laporan Excel, Supabase | Orders, stock count and vendors in chat, Excel reports, Supabase |
