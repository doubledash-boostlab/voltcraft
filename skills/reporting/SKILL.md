---
name: reporting
description: Susun laporan Excel Wirely yang rapi dan siap kirim - mingguan, bulanan, stok, penjualan, piutang, audit. Pakai untuk "buat laporan", "laporan bulanan", "jadikan excel", "kirim ke excel", "report".
---
# Laporan Excel

Setiap laporan berakhir sebagai file, bukan hanya teks di chat.

1. Pastikan jenis dan periode. Tidak disebut: bulan berjalan, dan katakan.
2. Data lewat tool Wirely; angka tidak boleh dikarang atau dibulatkan diam-diam.
3. Satu jenis data: `export_excel` (stok, log, vendor, customer, quotation, order, opname). File ada di `Documents/Wirely`.
4. Gabungan beberapa data: kalau eksekusi kode tersedia, buat satu `.xlsx` dengan sheet `Ringkasan` (angka utama, tiga hal yang perlu tindakan), lalu satu sheet per data; judul kolom Indonesia, format rupiah, total di bawah. Kalau tidak, buat beberapa file dengan `export_excel`, atau arahkan ke web: halaman Analisa, tombol "Semua temuan ke Excel" dan "Excel semua data".
5. Balas: lokasi file, 3-5 baris isi terpenting.

HPP, fee, dan profit hanya untuk owner/admin; jangan masuk laporan yang akan diteruskan ke customer. Audit: skill `audit`. Presentasi: skill `presentasi`.
