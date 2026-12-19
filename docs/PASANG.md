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

1. Buat project di supabase.com.
2. SQL Editor: tempel seluruh isi `supabase/migrations/0001_voltcraft.sql`, jalankan. File lain di folder itu dijalankan berurutan.
3. Daftarkan diri sebagai owner (ganti email dan nama):
   ```sql
   insert into members(email, name, role) values ('email@kamu.com', 'Nama Kamu', 'owner');
   ```
4. Authentication → Add user: email yang sama, buat password. 
   **Wajib:** matikan pendaftaran umum (Authentication → Sign In / Providers → *Allow new users to sign up*). Hak akses dicocokkan lewat email, jadi kalau pendaftaran terbuka, orang lain bisa mendaftar memakai email anggota yang belum punya akun.
5. Buat sendiri file `~/.voltcraft/config.json`. Jangan kirim password lewat chat.
   ```json
   { "url": "https://xxxx.supabase.co", "anon_key": "...", "email": "email@kamu.com", "password": "..." }
   ```
6. `chmod 600 ~/.voltcraft/config.json`, lalu mulai sesi baru.

Anggota lain: tambah di halaman **Team** dan buat akunnya di Authentication. Masing-masing punya `config.json` sendiri.

**Jangan pernah** menaruh kunci `service_role` di config, web, atau GitHub.

Web untuk tim tanpa plugin: unggah folder `web/` ke hosting statis, isi `url` dan `anonKey` di `web/config.js`.

## 5. Email, Calendar, Drive

Pakai connector di akun Claude / ChatGPT masing-masing. Plugin tidak menyimpan akses email.

## Kalau bermasalah

| Gejala | Coba |
|---|---|
| Tool VoltCraft tidak muncul | Mulai sesi baru; cek `node -v` |
| Port 4173 dipakai | Set `VOLTCRAFT_PORT` |
| Ditolak "belum terdaftar" | Email di `members` harus sama dengan akun login |
