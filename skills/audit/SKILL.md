---
name: audit
description: Audit tajam atas data Wirely - cari salah input, kebocoran stok, penjualan yang tidak tertagih, harga janggal, perubahan mencurigakan, dengan bukti dan tindakan. Pakai untuk "audit", "audit tajam", "ada yang tidak beres?", "kenapa selisih", "cek kebocoran".
---
# Audit tajam

Hanya membaca. Perbaikan baru dijalankan sesudah disetujui, lewat skill terkait.

## Ambil semua dulu
`dashboard`, `cek_stok`, `lihat_quotation`, `lihat_order`, `lihat_opname`, `lihat_tugas`, `log_stok` (`limit: 5000`), `log_aktivitas` (owner/admin). Periode tidak disebut: 90 hari terakhir, dan katakan. Mentok limit: persempit, jangan sebut lengkap.

## Periksa, urut dari uang yang paling berisiko
1. Uang: deal/selesai belum lunas; pembayaran dibatalkan; diskon di luar kebiasaan; harga baris quotation di bawah modal.
2. Barang: quotation selesai yang jumlah keluarnya beda; keluar tanpa `ref` dan `note`; PO diterima tanpa barang masuk; selisih opname; kemungkinan input dobel (SKU, jumlah, gudang sama, berdekatan).
3. Perubahan: harga, modal, atau data customer/vendor yang diubah (sebelum dan sesudah); koreksi dan pembatalan beruntun oleh akun yang sama; entri "sql langsung".
4. Disiplin: quotation menunggu lama, tugas lewat tenggat, barang tanpa harga atau tanpa minimum.

## Format temuan
Tiap temuan: tingkat (tinggi, sedang, rendah), bukti (id, waktu, akun, angka), dampak rupiah kalau bisa dihitung, satu tindakan. Tulis "perlu dicek", jangan menuduh. Tutup dengan: apa saja yang sudah diperiksa, apa yang tidak bisa diperiksa, dan tiga tindakan teratas. Lalu tawarkan file Excel (skill `reporting`).
