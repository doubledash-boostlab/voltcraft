---
name: opname
description: Stok opname (hitung fisik gudang) - mulai, isi hasil hitung dari chat, lihat selisih, selesaikan, dan laporan dalam tabel atau Excel. Pakai untuk "opname gudang", "hitung stok fisik", "selisih stok", "data opname".
---
# Stok opname

1. `lihat_opname` status `draft`: lanjutkan yang ada untuk gudang itu. Belum ada: `simpan_opname` dengan `warehouse`.
2. Isi hitungan: `simpan_opname` dengan `id` dan `lines` [{sku, counted}]. Boleh dicicil, juga dari laptop atau akun lain. Sesudah tiap cicilan sebutkan berapa SKU sudah dihitung dan mana yang belum.
3. Nama barang tidak jelas: cocokkan dengan `cek_stok`, tanya bila ragu. Jangan mengisi `counted` yang tidak disebut. "Habis" berarti 0, bukan dilewati.
4. Tampilkan SKU, nama, sistem, fisik, selisih (`lihat_opname`). Tanyakan alasan selisih besar dan simpan di `note`.
5. Tunggu "ya", lalu `status_opname` `selesai`. Stok disesuaikan dengan fisik; barang yang tidak dihitung tidak berubah.
6. Excel: `export_excel` report `opname` (bisa `id`).

Jangan pakai `catat_stok` koreksi untuk hasil opname.
