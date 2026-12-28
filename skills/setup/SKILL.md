---
name: setup
description: Pasang, cek, atau sambungkan Wirely ke Supabase. Pakai saat pengguna baru install, minta "cek koneksi", atau muncul error login/koneksi.
---
# Setup Wirely

## Cek
1. Panggil `buka_web`. Jawabannya berisi alamat web dan `tersambung`. Berikan alamat itu utuh (termasuk `?k=...`), karena tanpa itu web menolak.
2. Panggil `dashboard` untuk memastikan database menjawab.
3. Laporkan status, alamat web, jumlah SKU. Kalau gagal, tampilkan pesan error apa adanya.

## Sambungkan Supabase
Sekali per komputer. **Cara utama, tanpa terminal:** panggil `buka_web`, berikan alamatnya, lalu pandu pengguna di halaman Pengaturan Awal (tempel token Supabase, pilih atau buat database, isi nama, email, password). Memperbarui database: Pengaturan > Sambungan database. Token dan password diketik di halaman itu, jangan di chat.

Cara manual, hanya kalau pengguna tidak mau memakai token:
1. Pengguna belum punya project: buat di supabase.com, jalankan `supabase/setup.sql` di SQL Editor, tambah user di Authentication, daftarkan email itu sebagai owner, matikan pendaftaran umum.
2. Berikan perintah ini untuk dijalankan **pengguna sendiri** di terminal. Jangan menjalankannya dan jangan menanyakan isinya.
   ```bash
   ~/.wirely/bin/wirely connect
   ```
   Kalau folder lama `~/.voltcraft` yang terpakai, program ada di `~/.voltcraft/bin/wirely`. Di Windows: `%USERPROFILE%\.wirely\bin\wirely.exe connect`.
3. Sesudah "Tersambung", panggil `dashboard` lagi.

Laptop kedua dengan akun yang sama: pasang programnya, lalu `connect` dengan URL, key, email, password yang sama. Datanya sama.

## Dipakai bersama
Semua komputer dan aplikasi (Claude Code, Codex, web) yang tersambung ke project Supabase yang sama melihat data yang sama. Tool chat selalu membaca data terbaru; di web klik "Muat ulang". Satu orang satu akun supaya log menyebut orangnya. Perbarui plugin di semua komputer ke versi yang sama.

## Dari HP
Plugin berjalan di komputer, jadi aplikasi Claude atau ChatGPT di HP tidak bisa memakai Wirely sendiri. Yang bisa: Remote Control Claude Code (sesi di komputer dikendalikan dari aplikasi Claude di HP; komputer harus menyala dan sesi terbuka). Jangan menyarankan konektor database umum untuk mencatat: itu melewati hak akses dan log Wirely.

## Larangan
- Jangan minta password, service_role key, atau token ditempel di chat. Jangan menulis file config untuk mereka.
