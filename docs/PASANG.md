# Pasang VoltCraft

Butuh Node.js 20+ (`node -v`). Ganti `/path/ke/invetory-sigma` dengan folder repo, atau `user/repo` GitHub sesudah diunggah.

## 1. Claude Code

```bash
claude plugin marketplace add /path/ke/invetory-sigma
```
```bash
claude plugin install voltcraft@voltcraft
```

Buka sesi baru, ketik: `buka web voltcraft`. Pemasangan database lokal pertama butuh internet dan sekitar satu menit.

## 2. Codex

```bash
codex plugin marketplace add /path/ke/invetory-sigma
```
```bash
codex plugin add voltcraft@voltcraft
```

Mulai sesi baru, ketik: `buka web voltcraft`.

## 3. Coba

1. Di Dashboard klik **Muat data contoh**.
2. Menu **Denah 2D/3D** → buka contoh → **Buat quotation**.
3. Di chat: `cek stok downlight`, `masuk 10 pcs DEMO-DL9 dari Vendor Contoh`, `buatkan quo 5 downlight untuk Pak Budi`.

Stok milikmu sendiri: minta di chat `import <lokasi file Excel/CSV>`. Simpan file itu di folder `data-saya/` supaya tidak ikut ke GitHub. Periksa dulu hasil pratinjaunya; harga masih kosong. Data contoh dan data asli sebaiknya tidak dicampur: hapus folder `~/.voltcraft/db` untuk mulai dari kosong (semua data lokal hilang).

## 4. Supabase (dipakai tim)

Cara termudah: di chat ketik `sambungkan voltcraft ke supabase` dan jalankan perintah yang diberikan (atau `npm run connect` di folder repo). Langkah 3 dan 4 di bawah dikerjakan perintah itu. Cukup sekali per komputer. Claude Code dan Codex membaca file yang sama (`~/.voltcraft/config.json`), jadi keduanya memakai satu database.

1. Buat project di supabase.com.
2. Authentication → Add user: email dan password untuk dirimu.
   **Wajib:** matikan pendaftaran umum (Authentication → Sign In / Providers → *Allow new users to sign up*). Hak akses dicocokkan lewat email, jadi kalau pendaftaran terbuka, orang lain bisa mendaftar memakai email anggota yang belum punya akun.
3. Buat sendiri file `~/.voltcraft/config.json`. Jangan kirim password lewat chat.
   ```json
   { "url": "https://xxxx.supabase.co", "anon_key": "...", "email": "email@kamu.com", "password": "...",
     "db_url": "postgresql://postgres.xxxx:PASSWORD_DB@....pooler.supabase.com:5432/postgres" }
   ```
   `db_url`: tombol **Connect** di Supabase → **Session pooler**. Isi password database, bukan password akun.
4. `chmod 600 ~/.voltcraft/config.json`, lalu mulai sesi baru. Tabel dipasang otomatis dan email di atas menjadi owner pertama.

`db_url` memberi akses penuh ke database. Isi hanya di komputer pemilik project. Sertifikat server selalu diperiksa: unduh sertifikat SSL di Supabase (Database Settings → SSL) dan isi `"db_ca": "/lokasi/sertifikat.crt"`.

Tanpa `db_url`: tempel seluruh isi [`supabase/setup.sql`](../supabase/setup.sql) di SQL Editor, Run, lalu daftarkan owner:
```sql
insert into members(email, name, role) values ('email@kamu.com', 'Nama Kamu', 'owner');
```

Anggota lain: tambah di halaman **Team** dan buat akunnya di Authentication. Masing-masing punya `config.json` sendiri, **tanpa** `db_url`.

**Jangan pernah** menaruh kunci `service_role` di config, web, atau GitHub.

Web untuk tim tanpa plugin: unggah folder `web/` ke hosting statis, isi `url` dan `anonKey` di `web/config.js`.

### Update

1. Perbarui plugin, lalu mulai sesi baru.

   Claude Code:
   ```bash
   claude plugin marketplace update voltcraft
   ```
   ```bash
   claude plugin update voltcraft@voltcraft
   ```
   Codex:
   ```bash
   codex plugin marketplace upgrade voltcraft
   ```
   ```bash
   codex plugin add voltcraft@voltcraft
   ```
2. Pakai Supabase dengan `db_url`: selesai, database diperbarui otomatis saat dipakai pertama kali. Tanpa `db_url`: tempel lagi `supabase/setup.sql` di SQL Editor, Run. Data tidak dihapus.
3. Data lokal (tanpa Supabase) diperbarui otomatis.

Memindahkan data asli dari file CSV: lihat petunjuk di awal `supabase/impor-data-asli.sql`.

Susunan folder: `skills/` (alur chat), `server/` (alat chat dan web lokal), `web/` (`pages`, `components`, `domain`, `styles`), `supabase/migrations/` (database), `test/`.

Pemakaian bersama, log, dan muat ulang: lihat bagian **Dipakai bersama** di [README](../README.id.md).

## 5. Email, Calendar, Drive

Pakai connector di akun Claude / ChatGPT masing-masing. Plugin tidak menyimpan akses email.

## Kalau bermasalah

| Gejala | Coba |
|---|---|
| Tool VoltCraft tidak muncul | Mulai sesi baru; cek `node -v` |
| Port 4173 dipakai | Set `VOLTCRAFT_PORT` |
| Ditolak "belum terdaftar" | Email di `members` harus sama dengan akun login |
