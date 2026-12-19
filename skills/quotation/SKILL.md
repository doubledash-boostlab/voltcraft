---
name: quotation
description: Cek barang untuk penjualan lalu buat, revisi, dan ubah status quotation, catat pembayaran, export. Pakai untuk "buatkan quo", "penawaran untuk Pak X", "diskon 10%", "sudah deal", "sudah bayar DP", "salah catat pembayaran".
---
# Quotation

Alur satu proyek: denah (`denah`) → quotation → deal → tugas (`proyek`) dan stok cukup? (`cek_proyek`) → mutasi (`stok`) atau order (`order`) → keluarkan barang (`selesai`) → pembayaran → ringkasan (`laporan`).

## Dua alur
- **Langsung** (tanpa denah): barang dan jumlah disebut pengguna. Ikuti "Buat". Jangan minta denah.
- **Dari denah**: ikuti "Dari denah".

## Keluarkan barang langsung
"Keluarkan barang untuk quo X" dan belum deal: `cek_proyek`; bila gudang pilihan cukup, sebutkan langkahnya, minta satu "ya", lalu `status_quotation` berurutan `disetujui` (owner) → `terkirim` → `deal` → `selesai` dengan `wh`, mulai dari status sekarang. Kurang: jangan mulai; tawarkan gudang lain, mutasi, atau order. Barang tanpa quotation: buat quotation langsung dulu.

## Buat
1. Kumpulkan: customer, barang dan jumlah. Opsional: proyek, designer, ruang, diskon, gudang. Tanya hanya yang kurang.
2. Cocokkan nama barang ke SKU dengan `cek_stok`. Kalau lebih dari satu cocok, tanya.
3. `cek_kebutuhan`. Tampilkan baris, total, dan SEMUA peringatan (stok kurang, aksesoris kurang, tanpa harga). Tawarkan menambah aksesoris; jangan menambah diam-diam.
4. Setelah disetujui: `simpan_quotation`. Sebutkan nomornya.
5. `buka_web`, beri link `<url>#/quotation/<nomor>` untuk dilihat dan dicetak jadi PDF.

## Dari denah
`lihat_denah` untuk id-nya. `cek_kebutuhan` dengan `design_id` (dan `floor` bila hanya satu lantai), tampilkan hasilnya, lalu `simpan_quotation` dengan `design_id`, `floor`, `wh` tanpa `lines`. Lantai tidak disebut: tanya "lantai berapa atau semua?" bila denahnya bertingkat.

## Revisi
Sertakan `rev` dari `lihat_quotation`. Ditolak "sudah diubah orang lain": ambil ulang, tunjukkan bedanya, baru simpan lagi.

`simpan_quotation` dengan `number` dan seluruh baris (bukan hanya yang berubah). Ambil baris lama dengan `lihat_quotation`. Revisi mengembalikan status ke draft. Gudang, proyek, designer, diskon, dan fee yang tidak dikirim tetap seperti semula. Jangan pakai `design_id` untuk revisi kecuali pengguna minta isi ulang dari denah: baris tambahan akan hilang.
Harga: baris tanpa `price` memakai harga lama quotation itu; barang baru memakai harga jual. Isi `price` hanya bila pengguna mengubah harga. Untuk memperbarui ke harga terbaru, ambil dari `cek_stok` dan isi `price`. Saat `cek_kebutuhan`, sertakan `price` lama supaya totalnya sama dengan yang akan disimpan.

## Status
draft → disetujui (owner/admin) → terkirim → deal (stok dipesan) → selesai (stok keluar).
`deal` otomatis membuat tugas "Pekerjaan / Work <nomor>" (label = nomor quotation). Ditanya sudah dikerjakan atau belum: `lihat_tugas`.
`hold` menunda (pesanan stok dilepas), `lanjut` mengembalikan. Sebelum `selesai` jalankan `cek_proyek`; `wh` = gudang pengeluaran. Stok kurang ditolak: mutasi atau order dulu. `batal` kapan saja sebelum selesai. Konfirmasi sebelum `status_quotation`. Bila deal tetapi `stok_kurang` terisi, sampaikan dan usulkan pesan ke vendor.

## Pembayaran
`catat_pembayaran` hanya untuk uang yang benar-benar sudah diterima.
Salah input: `lihat_quotation` → cari `id` di `payments`, konfirmasi, `batalkan_pembayaran` dengan alasan (owner/admin), lalu catat yang benar.

## Aturan
- Harga dari database. Harga khusus hanya bila pengguna menyebutnya.
- HPP dan profit jangan dimasukkan ke teks untuk customer.
- Excel: `export_excel` report `quotation`.

## Pembagian internal
Owner/admin bisa mengisi `fee_design`, `fee_testcom`, `testcom_by`. Hasil `lihat_quotation` memuat `net_profit` = profit kotor dikurangi kedua fee (kosong bila ada harga modal yang belum diisi). Angka ini internal: jangan masukkan ke pesan, PDF, atau email untuk customer.
