---
name: master-data
description: Kelola barang, grup, vendor, customer, team dan role, gudang, relasi aksesoris, dan import daftar barang dari Excel/CSV. Pakai untuk "tambah vendor", "ubah harga", "import excel ini", "lampu ini butuh driver itu".
---
# Data master

## Tambah atau ubah
`simpan_master` dengan `entity`: `items`, `vendors`, `customers`, `warehouses`, `members`. Lihat dulu dengan `daftar_master` / `cek_stok` supaya tidak dobel (ejaan nama vendor/customer harus sama).
Field kosong tidak menimpa data lama.

Role team: owner, admin (semua akses, lihat modal), gudang (stok), sales (customer, quotation), designer (denah), viewer (baca). Di mode Supabase, akun login juga harus dibuat di Supabase Authentication.

## Grup barang
Lighting · Driver & Power · Saklar & Stop Kontak · Smart Home Panel · Smart Home Saklar & Sensor · Relay & Aktuator · Jaringan & Keamanan · Kabel & Instalasi

## Aksesoris
`atur_relasi` `butuh` (wajib ada, mis. lampu NoDriver butuh driver dengan arus mA yang sama), `cocok`, `pengganti`. Jangan menebak kecocokan listrik: baca dari datasheet atau deskripsi, sebutkan sumbernya, minta konfirmasi.

## Import Excel/CSV
1. Baca file pengguna (pakai Python bila perlu). Petakan kolom ke: `sku,name,brand,grp,sub_grp,uom,vendor,sell_price,cost,min_stock,stock,wh`.
2. Sel kosong biarkan kosong. Jangan mengisi harga, satuan, atau gudang karangan; tanya.
3. `import_barang` dengan `commit: false`, tampilkan jumlah baru/diubah/error.
4. Setelah disetujui, ulangi dengan `commit: true`.

`stock` hanya dipakai untuk SKU yang belum punya transaksi, jadi import ulang tidak menggandakan stok.

Grup dan Brand punya master sendiri (`groups`, `brands`). Sebelum menambah barang, cek `daftar_master` dan pakai ejaan yang sudah ada.
