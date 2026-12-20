---
name: laporan-harian
description: Laporan stok harian per tanggal (masuk, keluar, mutasi, koreksi) beserta quotation/PO dan statusnya, dan audit untuk mencari kesalahan pencatatan. Pakai untuk "laporan harian", "pergerakan tanggal 1 sampai 5", "audit stok", "kenapa stok selisih", "cek kalau ada salah input".
---
# Laporan harian dan audit

Hanya membaca. Perbaikan dilakukan lewat skill terkait sesudah disetujui.

## Ambil data
1. Rentang tanggal tidak disebut: tanya. "Tanggal 1 sampai 5" tanpa bulan: pakai bulan berjalan dan sebutkan.
2. `log_stok` dengan `limit: 5000`. Database memotong tanggal dalam UTC, jadi `since` dimundurkan sehari dan `until` dimajukan sehari, lalu saring lagi menurut tanggal lokal (default Asia/Jakarta). Jumlah baris mentok di limit: persempit rentang, jangan laporkan sebagai lengkap.
3. `lihat_quotation` (daftar) untuk status dan customer; `lihat_order` untuk PO. Cocokkan dengan kolom `ref`.

## Laporan per tanggal
Untuk tiap tanggal, juga yang kosong ("tidak ada pergerakan"):
| Referensi | Customer/Vendor | Status sekarang | SKU | Jenis | Jumlah | Gudang | Oleh, lewat |
Lalu ringkas: total masuk, keluar, mutasi, koreksi, batal. Mutasi bukan barang masuk atau keluar.
Status adalah status saat ini, bukan status pada tanggal itu. Sertakan juga quotation yang dibuat pada rentang itu tetapi belum mengeluarkan barang.
Riwayat satu barang: `log_stok` dengan `sku`, tampilkan urut waktu. Saldo awal = stok sekarang dikurangi pergerakan sesudahnya; tulis "hitungan".

## Audit: cari yang janggal
Laporkan sebagai "perlu dicek", bukan menuduh salah.
- Koreksi dan pembatalan: siapa, kapan, alasannya (`note`, `reverses`).
- Keluar tanpa `ref` dan tanpa `note`.
- Kemungkinan dobel: baris sama (SKU, jumlah, gudang, ref) berdekatan; atau keluar manual dengan `ref` quotation yang juga `selesai`.
- Quotation `selesai` tetapi jumlah keluar dengan `ref`-nya tidak sama dengan barisnya (`lihat_quotation` number).
- PO `diterima` tetapi barang masuknya tidak cocok.
- Belum lunas: quotation `selesai` dengan `paid` kurang dari total.
- Perubahan harga, data, atau pembayaran: `log_aktivitas` (owner/admin), tampilkan sebelum dan sesudah.
- Selisih fisik: usulkan skill `opname`.
Tiap temuan: bukti (id transaksi, waktu, akun) dan usulan perbaikan (`batalkan_stok`, opname, revisi). Tidak ada temuan: katakan apa saja yang sudah diperiksa.

Excel: `export_excel` report `log` berisi seluruh riwayat terbaru, bukan hanya rentang ini; katakan itu.
