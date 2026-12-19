---
name: order
description: Order barang ke vendor (purchase order) - buat, kirim, terima barang, batal, dan data/laporan order dalam tabel atau Excel. Pakai untuk "order barang", "pesan ke vendor", "PO", "barang sudah datang", "order untuk proyek apa".
---
# Order barang (purchase order)

## Baca
- `lihat_order` (`status`: draft/dipesan/diterima/batal, `vendor`, `quotation`, `id`).
- Perlu dipesan: `cek_stok` dengan `low: true`. Cek dulu apakah sudah ada PO draft/dipesan untuk barang itu supaya tidak dobel.

## Untuk proyek
Cari nomor di `lihat_quotation`, lalu `cek_proyek`. Pesan hanya `short` dikurangi `on_order`. Gudang lain masih punya? Tawarkan mutasi dulu. `simpan_order` dengan `quotation`. Satu PO per vendor.

## Buat dan jalankan
1. Vendor (`daftar_master` vendors; nama yang salah eja akan jadi vendor baru), gudang tujuan, SKU, jumlah.
2. Tabel: SKU, nama, jumlah, harga beli, subtotal. Tunggu "ya".
3. `simpan_order` (draft). Sebutkan nomor PO.
4. Sudah dikirim ke vendor: `status_order` `dipesan`.
5. Barang datang: cocokkan jumlah dengan PO, lalu `status_order` `diterima`. Seluruh jumlah PO masuk stok otomatis; jangan `catat_stok` lagi.
   Datang sebagian atau beda: PO yang sudah dipesan tidak bisa diubah. Jangan tandai diterima; tawarkan `status_order` `batal` lalu dua PO baru (yang datang, dan sisanya).

Hanya PO draft yang bisa diubah (`lines` mengganti seluruh daftar).

## Cara mencatat (berlaku untuk semua perubahan)
1. Baca dulu data yang ada. Jangan menebak SKU, nama, gudang, nomor, atau angka; kalau kurang atau ambigu, tanya sekaligus dalam satu pesan.
2. Tampilkan ringkasan yang akan disimpan, tunggu "ya". Satu "ya" untuk daftar yang ditampilkan utuh.
3. Simpan. Kalau tool menolak, tampilkan pesannya apa adanya dan jangan diakali.
4. Balas dengan bukti: nomor atau id, apa yang berubah, sisa atau status sesudahnya, dan langkah berikutnya bila ada.
5. Beberapa barang dalam satu pesan: hitung barisnya, dan sesudah menyimpan sebutkan berapa yang berhasil dan mana yang gagal. Jangan ada yang dilewati diam-diam.

## Laporan
Tabel: Nomor, Tanggal, Proyek, Quotation, Vendor, Gudang, Status, SKU, Nama, Jumlah, Harga beli, Subtotal. Excel: `export_excel` report `order` (bisa `id`). Harga beli hanya terlihat owner/admin.
