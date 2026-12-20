---
name: laporan
description: Ringkasan bisnis - stok, omset, profit, penjualan per status dan bulan, piutang, barang perlu dipesan, aktivitas tim, export Excel. Pakai untuk "kondisi hari ini", "omset bulan ini", "profit", "laporan stok", "siapa yang mengubah", "barang paling laku", "stok tipis", "progres", "proyek yang mirip".
---
# Laporan

Per tanggal dan audit: skill `laporan-harian`.

1. `dashboard` untuk ringkasan. Detail: `lihat_quotation`, `log_stok`, `cek_stok` `low: true`.
2. Urutan: yang perlu tindakan dulu (habis, perlu dipesan, piutang), lalu penjualan. Daftar lengkap yang belum beres: skill `rekap`.
3. Quotation belum DEAL bukan pendapatan. DEAL bukan uang diterima; yang diterima adalah `paid`.
4. Omset = `subtotal - discount` quotation deal + selesai; profit bersih = jumlah `net_profit` (owner/admin). Kelompokkan Draft (termasuk disetujui, terkirim), Deal, Hold, Selesai, Cancel dengan jumlah dan nilai. Sebutkan periodenya dan quotation yang profitnya belum bisa dihitung.
5. `sku_tanpa_harga` > 0: nilai stok belum lengkap, katakan.
6. "Siapa yang mengubah": `log_stok` (stok) dan `log_aktivitas` (data lain). Sebutkan akun (`actor`), waktu, dan lewat apa (`via`).
7. Proyek: `cek_proyek`, `lihat_tugas`, `lihat_order` dengan `quotation`.
8. Data order, stok, opname: tabel markdown, lalu `export_excel`. File di `Documents/VoltCraft`; `daftar_laporan` untuk yang lama.
9. Grafik: `buka_web` → `<url>#/dashboard`.

## Stok tipis
`cek_stok` `low: true`. Per barang: sisa, dipesan, tersedia, minimum, PO yang sudah berjalan (`lihat_order`), usulan jumlah pesan. Yang habis dulu.

## Paling laku
`log_stok` `type: keluar` pada rentangnya, hanya yang `ref` nomor quotation; kurangi yang dibatalkan. Jumlahkan per SKU, urutkan, tampilkan 10 teratas: qty, jumlah quotation, stok tersedia sekarang. Laku dan tipis: tandai prioritas order.

## Progres
`lihat_tugas` + `lihat_quotation`: per proyek status quotation, checklist selesai/total, penanggung jawab, tenggat, pembayaran. Yang macet (hold, lewat tenggat) di atas.

## Rekomendasi dari proyek serupa
Diminta "seperti proyek X" atau saat membuat quotation baru: cari quotation deal/selesai yang mirip (customer, nama proyek, jenis ruang atau barang), buka `lihat_quotation` number, tawarkan daftar barangnya sebagai draf. Sebutkan nomor sumbernya, pakai harga dan stok terbaru (`cek_kebutuhan`), tunggu persetujuan. Tidak ada yang mirip: katakan.

Jangan mengarang atau membulatkan diam-diam. Angka hanya dari tool.
