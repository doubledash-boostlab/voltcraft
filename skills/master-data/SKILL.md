---
name: master-data
description: Kelola barang, grup, brand, vendor, customer, team dan role, gudang, relasi aksesoris, dan import daftar barang dari Excel/CSV. Pakai untuk "tambah barang", "tambah customer", "ubah harga", "tambah anggota", "import excel ini", "lampu ini butuh driver itu".
---
# Data master

## Tambah atau ubah
Lihat dulu (`cek_stok` untuk barang, `daftar_master` untuk yang lain) supaya tidak dobel, lalu `simpan_master`.

| entity | isi minimal | catatan |
|---|---|---|
| `items` | sku, name | lengkapi brand, grp, sub_grp, uom, vendor, sell_price, cost, min_stock bila diketahui |
| `vendors` | name | country, contact, email, phone, notes (lihat skill `vendor`) |
| `customers` | name | address, contact, email, phone, notes |
| `warehouses` | code, name | |
| `members` | email, name, role | saat mengubah kirim juga role dan active, supaya tidak berubah tanpa sengaja |
| `groups`, `brands` | name | pakai ejaan yang sudah ada |

Field kosong pada barang, vendor, dan customer tidak menimpa data lama.
Sesudah menambah barang, sebutkan yang masih kosong: harga jual, harga modal, stok minimum. Stok awal dicatat lewat skill `stok`.

Role: owner, admin (semua akses, lihat modal), gudang (stok), sales (customer, quotation), designer (denah), viewer (baca). Di Supabase, akun login juga dibuat di Authentication.

## Grup barang
Lighting · Driver & Power · Saklar & Stop Kontak · Smart Home Panel · Smart Home Saklar & Sensor · Relay & Aktuator · Jaringan & Keamanan · Kabel & Instalasi

## Aksesoris
`atur_relasi` `butuh` (wajib ada, mis. lampu NoDriver butuh driver dengan arus mA sama), `cocok`, `pengganti`. Jangan menebak kecocokan listrik: baca dari datasheet atau deskripsi, sebutkan sumbernya, konfirmasi.

## Import Excel/CSV
1. Baca file. Petakan kolom: `sku,name,brand,grp,sub_grp,uom,vendor,sell_price,cost,min_stock,stock,wh`.
2. Sel kosong biarkan kosong. Jangan mengarang harga, satuan, atau gudang.
3. `import_barang` `commit: false`; tampilkan jumlah baris file, baru, diubah, error.
4. Setelah disetujui, `commit: true`. Cocokkan jumlahnya dengan preview.

`stock` hanya dipakai untuk SKU yang belum punya transaksi, jadi import ulang tidak menggandakan stok.

## Cara mencatat (berlaku untuk semua perubahan)
1. Baca dulu data yang ada. Jangan menebak SKU, nama, gudang, nomor, atau angka; kalau kurang atau ambigu, tanya sekaligus dalam satu pesan.
2. Tampilkan ringkasan yang akan disimpan, tunggu "ya". Satu "ya" untuk daftar yang ditampilkan utuh.
3. Simpan. Kalau tool menolak, tampilkan pesannya apa adanya dan jangan diakali.
4. Balas dengan bukti: nomor atau id, apa yang berubah, sisa atau status sesudahnya, dan langkah berikutnya bila ada.
5. Beberapa barang dalam satu pesan: hitung barisnya, dan sesudah menyimpan sebutkan berapa yang berhasil dan mana yang gagal. Jangan ada yang dilewati diam-diam.
