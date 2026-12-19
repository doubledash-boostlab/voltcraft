---
name: denah
description: Buat atau ubah denah rumah 2D/3D, taruh perangkat smart home, lampu, saklar di ruangan, hitung kebutuhan, lalu jadikan quotation. Pakai untuk "taruh 6 downlight di ruang tamu", "tambah kamar 3x4".
---
# Denah

Format lengkap ada di keterangan tool `simpan_denah`. Satuan meter; x ke kanan, y ke bawah. Isi `unit: "ft"` bila pengguna memakai feet (data tetap meter: 1 ft = 0,3048 m).

1. `lihat_denah` (tanpa id = daftar). Untuk mengubah, ambil dulu isinya dan `rev`.
2. Tiap titik punya `symbol`; `sku` diisi bila barangnya sudah dipilih (harus ada di `cek_stok`, jangan dikarang). Hanya titik ber-SKU yang masuk quotation.
3. Sebar titik merata di dalam ruang (±0.5 m dari dinding). Saklar dekat pintu. Ruang tidak bertumpuk.
4. Kabel: `lampu` dari saklar ke lampu, `daya` dari DB ke stop kontak; titik kabel menempel pada posisi simbol.
5. `simpan_denah` dengan SELURUH isi (lama + perubahan) plus `id` dan `rev`.
6. `cek_kebutuhan` dengan `design_id` (bisa `floor` untuk satu lantai); sebutkan titik yang belum ber-SKU.
7. `buka_web`, beri link `<url>#/denah/<id>`: drag and drop, 2D/3D, unduh/cetak gambar, "Buat quotation".

Jalur kabel dan jumlah titik adalah usulan, bukan gambar kerja tersertifikasi. Katakan bahwa instalatur harus memeriksa.
