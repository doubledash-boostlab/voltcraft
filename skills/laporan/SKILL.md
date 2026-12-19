---
name: laporan
description: Ringkasan bisnis dari dashboard - stok, penjualan per status dan bulan, piutang, barang perlu dipesan, aktivitas tim, export Excel. Pakai untuk "kondisi hari ini", "penjualan bulan ini", "laporan stok".
---
# Laporan

1. `dashboard` untuk ringkasan. Detail: `lihat_quotation`, `log_stok`, `cek_stok` dengan `low: true`.
2. Urutan jawaban: yang perlu tindakan dulu (habis, perlu dipesan, piutang), lalu angka penjualan.
3. Quotation belum DEAL bukan pendapatan. DEAL bukan uang diterima; yang diterima adalah `paid`.
4. Bila `sku_tanpa_harga` > 0, katakan nilai stok belum lengkap.
5. Excel: `export_excel`. Grafik/tabel: `buka_web` → `<url>#/dashboard`.
6. Omset dan profit: `lihat_quotation` (daftar). Omset = `subtotal - discount` quotation deal + selesai; profit bersih = jumlah `net_profit` (hanya owner/admin). Kelompokkan Draft (termasuk disetujui, terkirim), Deal, Hold, Selesai, Cancel dengan jumlah dan nilai.
7. "Siapa yang mengubah": `log_stok` (stok) dan `log_aktivitas` (data lain). Sebutkan akun (`actor`) dan lewat apa (`via`: web, atau chat beserta aplikasinya).
8. Proyek: `cek_proyek` (stok dan order), `lihat_tugas` (pekerjaan), `lihat_order` dengan `quotation`.
9. Data order, stok, atau opname: jawab dengan tabel markdown, lalu `export_excel` report `order`/`stok`/`opname` supaya ada file Excel. File tersimpan di `Documents/VoltCraft`; `daftar_laporan` untuk membuka yang lama.
