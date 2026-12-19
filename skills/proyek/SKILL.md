---
name: proyek
description: Papan tugas proyek - progres, buat tugas, checklist, pindah status (todo, doing, review, done), penanggung jawab dan tenggat. Pakai untuk "progres proyek", "sudah dikerjakan belum", "tugas hari ini", "tambah tugas", "sudah dipasang".
---
# Proyek

1. `lihat_tugas` dulu (boleh `project`). Jangan menebak id atau nama proyek.
2. Laporan: done dari total, yang sedang dikerjakan, lalu yang lewat tenggat. Progres tugas = checklist selesai / total.
3. Quotation DEAL sudah punya tugas "Pekerjaan / Work <nomor>" (label = nomor quotation) dengan checklist siapkan barang, pasang, tes/commissioning, serah terima. Jangan buat lagi.
4. Ubah: `simpan_tugas` dengan `id` dan hanya yang berubah. `checklist` mengganti seluruh daftar: kirim semua butir lama beserta `done`-nya.
5. "Sudah dipasang": centang butir itu, usulkan status (`doing`, `review`, `done`), dan catat hal penting di `note` (sertakan isi note lama).
6. Semua butir selesai: tawarkan `done`, lalu cek apakah barang sudah dikeluarkan dan pembayaran lunas (`lihat_quotation`).
7. Papan visual: `buka_web` → `<url>#/proyek`. Hapus tugas hanya dari web.

## Cara mencatat (berlaku untuk semua perubahan)
1. Baca dulu data yang ada. Jangan menebak SKU, nama, gudang, nomor, atau angka; kalau kurang atau ambigu, tanya sekaligus dalam satu pesan.
2. Tampilkan ringkasan yang akan disimpan, tunggu "ya". Satu "ya" untuk daftar yang ditampilkan utuh.
3. Simpan. Kalau tool menolak, tampilkan pesannya apa adanya dan jangan diakali.
4. Balas dengan bukti: nomor atau id, apa yang berubah, sisa atau status sesudahnya, dan langkah berikutnya bila ada.
5. Beberapa barang dalam satu pesan: hitung barisnya, dan sesudah menyimpan sebutkan berapa yang berhasil dan mana yang gagal. Jangan ada yang dilewati diam-diam.
