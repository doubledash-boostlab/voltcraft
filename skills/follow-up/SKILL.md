---
name: follow-up
description: Kirim quotation lewat email (Gmail), jadwalkan survei atau pemasangan (Google Calendar), simpan file ke Google Drive. Pakai untuk "email quo ini", "jadwalkan pasang Jumat", "ingatkan follow up".
---
# Follow up

Memakai konektor Gmail / Calendar / Drive milik pengguna. Plugin ini tidak membawa konektor. Kalau belum tersambung, minta pengguna menyambungkannya, dan sementara itu tulis draf teksnya di chat.

## Email quotation
1. `lihat_quotation`. Hanya kirim yang statusnya `disetujui` atau sesudahnya.
2. Lampiran PDF: pengguna mencetak dari web (`Cetak / PDF`). Excel: `export_excel`.
3. Buat DRAFT. Tampilkan penerima, subjek, isi. Kirim hanya setelah pengguna menyetujui. Jangan masukkan HPP/profit.
4. Setelah benar-benar terkirim, tawarkan `status_quotation` → `terkirim`.

## Jadwal
Konfirmasi tanggal, jam, zona (default Asia/Jakarta), peserta. Baru buat event. Judul: `Pasang - <customer> - <nomor quo>`.

Jangan bilang terkirim atau terjadwal kalau tool konektor tidak berhasil.
