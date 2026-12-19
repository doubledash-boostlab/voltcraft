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

## Pindah ke Supabase
Dilakukan pengguna sendiri, ikuti `docs/PASANG.md` di folder plugin. Ringkasnya:
1. Buat project Supabase, jalankan `supabase/migrations/*.sql` di SQL Editor.
2. Buat user di Authentication, lalu daftarkan email itu sebagai owner di tabel `members`.
3. Pengguna membuat sendiri `~/.voltcraft/config.json`.
4. Restart Claude Code / Codex.

## Larangan
- Jangan minta password, service_role key, atau token ditempel di chat. Jangan menulis file config untuk mereka.
- Data lokal tidak otomatis pindah ke Supabase. Katakan itu kalau pengguna bertanya.
