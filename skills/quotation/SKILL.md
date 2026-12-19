---
name: quotation
description: Cek barang untuk penjualan lalu buat (langsung atau dari denah), revisi, ubah status, keluarkan barang, catat pembayaran, export. Pakai untuk "buatkan quo", "penawaran untuk Pak X", "diskon 10%", "sudah deal", "keluarkan barang", "sudah bayar DP", "salah catat pembayaran".
---
# Quotation

Alur: denah (`denah`) → quotation → deal → tugas (`proyek`) dan `cek_proyek` → mutasi (`stok`) atau order (`order`) → keluarkan barang → pembayaran → `rekap`.

## Dua alur
- **Langsung** (tanpa denah): barang dan jumlah disebut pengguna. Jangan minta denah.
- **Dari denah**: `lihat_denah` untuk id. `cek_kebutuhan` dengan `design_id` (dan `floor` bila satu lantai), tampilkan, lalu `simpan_quotation` dengan `design_id`, `floor`, `wh` tanpa `lines`. Denah bertingkat dan lantai tidak disebut: tanya "lantai berapa atau semua?".

## Buat
1. Kumpulkan: customer, barang dan jumlah, gudang. Opsional: proyek, designer (`daftar_master` members), ruang, diskon, pajak, catatan. Cek ejaan customer di `daftar_master` customers supaya tidak dobel.
2. Cocokkan barang ke SKU dengan `cek_stok`. Lebih dari satu cocok: tanya.
3. `cek_kebutuhan`. Tampilkan baris, total, dan SEMUA peringatan (stok kurang, aksesoris kurang, tanpa harga). Tawarkan aksesoris; jangan menambah diam-diam.
4. Setelah disetujui: `simpan_quotation`. Sebutkan nomor, total, gudang.
5. `buka_web`, beri link `<url>#/quotation/<nomor>` untuk dilihat dan dicetak PDF.

## Revisi
`lihat_quotation` dulu; kirim `number`, `rev`, dan SELURUH baris (lama + perubahan). Hanya draft, disetujui, atau terkirim. Revisi mengembalikan status ke draft. Gudang, proyek, designer, diskon, dan fee yang tidak dikirim tetap. Jangan pakai `design_id` untuk revisi kecuali diminta isi ulang dari denah. Ditolak "sudah diubah orang lain": ambil ulang, tunjukkan bedanya, baru simpan.
Harga: tanpa `price` = harga lama quotation itu, barang baru = harga jual. Isi `price` hanya bila diminta; saat `cek_kebutuhan` sertakan `price` lama supaya totalnya sama.

## Status
draft → disetujui (owner) → terkirim → deal (stok dipesan) → selesai (stok keluar dari gudang `wh`).
- `deal` membuat tugas "Pekerjaan / Work <nomor>" otomatis. Bila `stok_kurang` terisi, sampaikan dan usulkan mutasi atau order.
- `hold` menunda (pesanan stok dilepas), `lanjut` mengembalikan, `batal` sebelum selesai.
- Sebelum `selesai` jalankan `cek_proyek`. Konfirmasi sebelum `status_quotation`.

## Keluarkan barang langsung
"Keluarkan barang untuk quo X" dan belum deal: `cek_proyek`; bila gudang pilihan cukup, sebutkan langkahnya, minta satu "ya", lalu `status_quotation` berurutan dari status sekarang sampai `selesai` dengan `wh`. Kurang: jangan mulai; tawarkan gudang lain, mutasi, atau order. Belum ada quotation: buat yang langsung dulu.

## Pembayaran
- `catat_pembayaran` hanya untuk uang yang sudah diterima, dan hanya pada quotation deal atau selesai. DP datang sebelum deal: tanya apakah sudah deal. Isi `date` dan `ref` (bank/bukti). Sebutkan total dibayar dan sisanya.
- Salah input: `id` dari `payments` di `lihat_quotation`, `batalkan_pembayaran` dengan alasan (owner/admin), lalu catat yang benar.

## Cara mencatat (berlaku untuk semua perubahan)
1. Baca dulu data yang ada. Jangan menebak SKU, nama, gudang, nomor, atau angka; kalau kurang atau ambigu, tanya sekaligus dalam satu pesan.
2. Tampilkan ringkasan yang akan disimpan, tunggu "ya". Satu "ya" untuk daftar yang ditampilkan utuh.
3. Simpan. Kalau tool menolak, tampilkan pesannya apa adanya dan jangan diakali.
4. Balas dengan bukti: nomor atau id, apa yang berubah, sisa atau status sesudahnya, dan langkah berikutnya bila ada.
5. Beberapa barang dalam satu pesan: hitung barisnya, dan sesudah menyimpan sebutkan berapa yang berhasil dan mana yang gagal. Jangan ada yang dilewati diam-diam.

## Internal
Owner/admin bisa mengisi `fee_design`, `fee_testcom`, `testcom_by`; `net_profit` = profit kotor dikurangi fee (kosong bila harga modal belum lengkap). HPP, fee, dan profit jangan masuk ke pesan, PDF, atau email untuk customer. Excel: `export_excel` report `quotation`.
