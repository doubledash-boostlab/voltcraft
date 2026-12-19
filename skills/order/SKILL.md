---
name: order
description: Order barang ke vendor (purchase order) - buat, kirim, terima barang, batal, dan minta data/laporan order dalam bentuk tabel atau Excel. Pakai untuk "order barang", "pesan ke vendor", "PO", "barang sudah datang", "data order bulan ini".
---
# Order barang (purchase order)

## Baca
- `lihat_order` (`status`: draft/dipesan/diterima/batal, `vendor`, `id`).
- Yang perlu dipesan: `cek_stok` dengan `low: true`.

## Order untuk proyek
- "Order untuk proyek X": cari nomornya di `lihat_quotation` (kolom project/customer), lalu `cek_kebutuhan`. Pesan hanya yang `short` dikurangi `on_order`. Gudang lain masih punya? Tawarkan `catat_stok` mutasi dulu.
- `simpan_order` dengan `quotation` diisi nomornya. Satu PO per vendor.
- Ditanya "order ini untuk proyek apa / sampai mana": `lihat_order`, sebutkan project, customer, quotation_status, dan status PO.

## Buat order
1. Pastikan vendor (`daftar_master` vendors), gudang tujuan, SKU dan jumlah (`cek_stok`). Kalau ambigu, tanya.
2. Tampilkan tabel: SKU, nama, jumlah, harga beli, subtotal. Tunggu "ya".
3. `simpan_order` (draft). Sebutkan nomor PO.
4. Sudah dikirim ke vendor: `status_order` `dipesan`. Barang datang: `status_order` `diterima` (stok masuk otomatis, jangan `catat_stok` lagi).

## Laporan
- Di chat: tabel markdown dengan kolom Nomor, Tanggal, Proyek, Quotation, Vendor, Gudang, Status, SKU, Nama, Jumlah, Harga beli, Subtotal.
- Excel: `export_excel` report `order` (bisa `id`). Beri tahu lokasi file.

## Aturan
- Harga beli hanya terlihat owner/admin. Jangan mengarang angka.
- Satu konfirmasi untuk satu perubahan status.
