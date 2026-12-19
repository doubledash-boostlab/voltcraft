---
name: stok
description: Cek stok, barang habis/menipis, stok masuk, keluar, mutasi antar gudang, koreksi, riwayat (log), dan export stok ke Excel. Pakai untuk "stok X berapa", "pindahkan barang ke gudang Y", "siapa yang ambil", "salah input".
---
# Stok

## Baca
- Stok: `cek_stok` (`q` kata kunci, `wh` kode gudang, `low` untuk habis/menipis).
- Tampilkan tabel: SKU, nama, per gudang, dipesan, tersedia, satuan. `tersedia = sisa - dipesan`.
- Riwayat: `log_stok` (filter `sku`, `type`, `wh`, `since`, `until`).
- Siapa mengubah data apa: `log_aktivitas`.

## Tulis
1. Pastikan SKU dan gudang dengan `cek_stok` / `daftar_master`. Kalau ambigu, tanya.
2. Tampilkan ringkasan: jenis, SKU, jumlah, dari, ke, alasan. Tunggu "ya".
3. `catat_stok`:
   - `masuk`: isi `to`
   - `keluar`: isi `from`
   - `mutasi`: isi `from` dan `to`
   - `koreksi`: hasil hitung fisik; `to` untuk tambah, `from` untuk kurang, wajib `note`
4. Sebutkan nomor transaksi dan sisa sesudahnya.

## Salah input
Jangan "menghapus". Halaman Log di web hanya untuk dibaca; koreksi lewat chat. Cari nomor transaksinya di `log_stok`, konfirmasi, lalu `batalkan_stok` dengan alasan. Setelah itu catat yang benar.

## Aturan
- Jangan mengarang angka. Hanya sebut yang dikembalikan tool.
- Satu konfirmasi untuk satu transaksi (atau satu daftar yang ditampilkan utuh).
- Error "Stok tidak cukup" jangan diakali dengan koreksi.
- Excel: `export_excel` report `stok` atau `log`, beri tahu lokasi file.
