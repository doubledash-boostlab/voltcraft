---
name: setup
description: Pasang, cek, atau sambungkan VoltCraft (mode lokal atau Supabase). Pakai saat pengguna baru install, minta "cek koneksi", ingin pindah ke Supabase, atau muncul error login/koneksi.
---
# Setup VoltCraft

## Cek
1. Panggil `buka_web`. Jawabannya berisi alamat web dan mode (`lokal` atau `supabase`). Berikan alamat itu utuh (termasuk `?k=...`), karena tanpa itu web menolak.
2. Panggil `dashboard` untuk memastikan database menjawab.
3. Laporkan mode, alamat web, jumlah SKU. Kalau gagal, tampilkan pesan error apa adanya.

Pertama kali di mode lokal, server memasang database lokal (PGlite) ke `~/.voltcraft/deps`. Perlu internet dan bisa agak lama.

## Sambungkan Supabase
Sekali per komputer:
1. Panggil `buka_web`. Kalau mode sudah `supabase`, selesai (Claude Code dan Codex berbagi `~/.voltcraft/config.json`).
2. Pengguna belum punya project: buat di supabase.com, tambah user di Authentication, matikan pendaftaran umum.
3. Berikan perintah `cara_sambung` dari `buka_web` dalam blok kode, untuk dijalankan **pengguna sendiri** di terminal. Jangan menjalankannya dan jangan menanyakan isinya.
4. Sesudah "Tersambung", minta mulai sesi baru.

Laptop kedua dengan akun yang sama: perintah yang sama, URL, key, email, password yang sama, connection string dikosongkan. Datanya sama.

## Dipakai bersama
Semua komputer dan aplikasi (Claude Code, Codex, web) yang tersambung ke project Supabase yang sama melihat data yang sama. Tool chat selalu membaca data terbaru; di web klik "Muat ulang". Satu orang satu akun supaya log menyebut orangnya. Perbarui plugin di semua komputer ke versi yang sama.

## Dari HP
Plugin berjalan di komputer, jadi aplikasi Claude atau ChatGPT di HP tidak bisa memakai VoltCraft sendiri. Yang bisa: Remote Control Claude Code (sesi di komputer dikendalikan dari aplikasi Claude di HP; komputer harus menyala dan sesi terbuka). Jangan menyarankan konektor database umum untuk mencatat: itu melewati hak akses dan log VoltCraft.

## Larangan
- Jangan minta password, service_role key, atau token ditempel di chat. Jangan menulis file config untuk mereka.
- Data lokal tidak otomatis pindah ke Supabase. Katakan itu kalau pengguna bertanya.
