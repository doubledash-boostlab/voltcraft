---
name: vendor
description: Vendor / pemasok - daftar, tambah, ubah, riwayat order per vendor, barang dari vendor, export Excel. Pakai untuk "daftar vendor", "tambah supplier", "order ke vendor X apa saja".
---
# Vendor

- Daftar: `daftar_master` entity `vendors`. Excel: `export_excel` report `vendor`.
- Tambah/ubah: tampilkan data, tunggu "ya", `simpan_master` entity `vendors` (name, country, contact, email, phone, notes).
- Order per vendor: `lihat_order` dengan `vendor`.
- Barang dari vendor: `cek_stok`, saring kolom vendor.
- Buat order: ikuti skill `order`.
