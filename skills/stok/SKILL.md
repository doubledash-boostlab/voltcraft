---
name: stok
description: Cek stok, barang habis/menipis, stok masuk, keluar, mutasi antar gudang, koreksi, riwayat (log), dan export stok ke Excel. Pakai untuk "stok X berapa", "barang masuk", "pindahkan barang ke gudang Y", "siapa yang ambil", "salah input".
---
# Stok

## Baca
- `cek_stok`: `q` kata kunci, `wh` kode gudang, `grp` grup, `low` untuk habis/menipis.
- Tampilkan: SKU, nama, per gudang, dipesan, tersedia, satuan. `tersedia = sisa - dipesan`.
- Riwayat: `log_stok` (`sku`, `type`, `wh`, `since`, `until`). Perubahan data lain: `log_aktivitas`.

## Pilih jenis yang benar
| Kejadian | Pakai |
|---|---|
| Barang datang dari PO | skill `order`: `status_order` `diterima`. JANGAN `catat_stok` juga (dobel) |
| Barang datang tanpa PO | `catat_stok` `masuk`, isi `to` |
| Barang keluar untuk quotation | skill `quotation` (status `selesai`). JANGAN `catat_stok` keluar juga (dobel) |
| Keluar di luar quotation (rusak, sampel) | `catat_stok` `keluar`, isi `from`, tulis alasannya |
| Pindah gudang | `catat_stok` `mutasi`, isi `from` dan `to` |
| Hasil hitung seluruh gudang | skill `opname` |
| Selisih satu dua barang | `catat_stok` `koreksi`: `to` menambah, `from` mengurangi, wajib `note` |

Isi `ref` dengan nomor surat jalan, nota, atau nama proyek, dan `note` dengan siapa atau untuk apa. Ini yang dicari saat menelusuri log.

## Cara mencatat (berlaku untuk semua perubahan)
1. Baca dulu data yang ada. Jangan menebak SKU, nama, gudang, nomor, atau angka; kalau kurang atau ambigu, tanya sekaligus dalam satu pesan.
2. Tampilkan ringkasan yang akan disimpan, tunggu "ya". Satu "ya" untuk daftar yang ditampilkan utuh.
3. Simpan. Kalau tool menolak, tampilkan pesannya apa adanya dan jangan diakali.
4. Balas dengan bukti: nomor atau id, apa yang berubah, sisa atau status sesudahnya, dan langkah berikutnya bila ada.
5. Beberapa barang dalam satu pesan: hitung barisnya, dan sesudah menyimpan sebutkan berapa yang berhasil dan mana yang gagal. Jangan ada yang dilewati diam-diam.

## Salah input
Tidak ada yang dihapus. Cari id di `log_stok`, konfirmasi, `batalkan_stok` dengan alasan, lalu catat yang benar. Halaman Log di web hanya untuk dibaca.

## Aturan
- Error "Stok tidak cukup" jangan diakali dengan koreksi.
- Excel: `export_excel` report `stok` atau `log`; sebutkan lokasi file.
