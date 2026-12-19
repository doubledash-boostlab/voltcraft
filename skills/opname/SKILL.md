---
name: opname
description: Stok opname (hitung fisik gudang) - mulai, isi hasil hitung dari chat, lihat selisih, selesaikan, dan laporan opname dalam tabel atau Excel. Pakai untuk "opname gudang", "hitung stok fisik", "selisih stok", "data opname".
---
# Stok opname

1. Mulai: `simpan_opname` dengan `warehouse`. Cek dulu `lihat_opname` status `draft`, lanjutkan yang ada.
2. Isi hitungan: `simpan_opname` dengan `id` dan `lines` [{sku, counted}]. Boleh dicicil.
3. Tampilkan tabel SKU, nama, sistem, fisik, selisih (`lihat_opname`).
4. Tunggu "ya", lalu `status_opname` `selesai`. Stok dikoreksi sesuai fisik; barang yang tidak dihitung tidak berubah.
5. Laporan Excel: `export_excel` report `opname` (bisa `id`).

Jangan isi `counted` yang tidak disebut pengguna. Jangan pakai `catat_stok` koreksi untuk hasil opname.
