# Pasang Wirely

Wirely adalah satu program (`wirely`, atau `wirely.exe` di Windows). Web, alat chat untuk Claude, dan skill ada di dalamnya. Tidak perlu Node.js di komputer pemakai.

**Cara termudah tanpa terminal** ada di [README](../README.id.md#pasang): buka programnya dan ikuti Pengaturan Awal di browser. Di bawah ini cara manualnya.

## 1. Bangun programnya

Sekali saja, di komputer pembuat (butuh [Rust](https://rustup.rs)):

```bash
bash scripts/publish.sh mac
```

Hasilnya `bin/wirely`. Paket siap kirim ada di `publish/`. Untuk ikut membuat paket Windows, jalankan `bash scripts/publish.sh` tanpa `mac` (perlu Docker). Program ini tidak ditandatangani, jadi macOS dan Windows akan memperingatkan saat file hasil unduhan dibuka.

## 2. Pasang

```bash
bin/wirely setup
```

Program disalin ke `~/.wirely/bin`, skill dipasang, lalu didaftarkan ke Claude Code dan Claude Desktop. File setelan Claude Desktop yang lama disalin ke `.bak` lebih dulu. Tutup penuh Claude lalu buka lagi.

Codex:

```bash
codex mcp add wirely -- ~/.wirely/bin/wirely mcp
```

## 3. Coba

Sesudah Supabase tersambung (bagian 4):
1. Di Dashboard klik **Muat data contoh** (hanya untuk database percobaan).
2. Menu **Denah 2D/3D** → buka contoh → **Buat quotation**.
3. Di chat: `cek stok downlight`, `buatkan quo 5 downlight untuk Pak Budi`.

Stok milikmu sendiri: minta di chat `import <lokasi file Excel/CSV>`. Simpan file itu di folder `data-saya/` supaya tidak ikut ke GitHub.

## 4. Supabase (dipakai tim)

Cukup sekali per komputer. Semua aplikasi di komputer itu memakai setelan yang sama.

1. Buat project di supabase.com.
2. Tempel seluruh isi [`supabase/setup.sql`](../supabase/setup.sql) di SQL Editor, Run.
3. Authentication → Add user: email dan password untuk dirimu.
   **Wajib:** matikan pendaftaran umum (Authentication → Sign In / Providers → *Allow new users to sign up*). Hak akses dicocokkan lewat email, jadi kalau pendaftaran terbuka, orang lain bisa mendaftar memakai email anggota yang belum punya akun.
4. Daftarkan dirimu sebagai owner di SQL Editor:
   ```sql
   insert into members(email, name, role) values ('email@kamu.com', 'Nama Kamu', 'owner');
   ```
5. Di terminal, jalankan sendiri (jangan kirim password lewat chat):
   ```bash
   ~/.wirely/bin/wirely connect
   ```
   Isi Project URL, anon key, email, dan password. Password disimpan di Keychain (macOS) atau DPAPI (Windows).

Anggota lain: tambah di halaman **Team** dan buat akunnya di Authentication.

**Jangan pernah** menaruh kunci `service_role` di config, web, atau GitHub.

Web untuk tim tanpa plugin: unggah folder `web/` ke hosting statis, isi `url` dan `anonKey` di `web/config.js`.

### Update

1. Ambil kode terbaru, `bash scripts/publish.sh mac`, tutup Claude, lalu `bin/wirely setup`.
2. Jalankan lagi `supabase/setup.sql` di SQL Editor. Data tidak dihapus.

Memindahkan data asli dari file CSV: lihat petunjuk di awal `supabase/impor-data-asli.sql`.

Susunan folder: lihat [README](../README.id.md#susunan-folder).

## 5. Chat di dalam web

Ketuk tab Wirely di tepi kanan web, lalu di sesi Claude Code ketik `jaga chat wirely`. Yang menjawab sesi itu, memakai akun Claude kamu. Sesi berhenti menunggu setelah 20 menit tanpa pertanyaan, dan percakapan hilang saat program ditutup.

## 6. Email, Calendar, Drive

Pakai connector di akun Claude / ChatGPT masing-masing. Plugin tidak menyimpan akses email.

## Kalau bermasalah

| Gejala | Coba |
|---|---|
| Tool Wirely tidak muncul | Tutup penuh Claude lalu buka lagi; jalankan `bin/wirely setup` |
| Port 4173 dipakai | Set `WIRELY_PORT` |
| Ditolak "belum terdaftar" | Email di `members` harus sama dengan akun login |
| Lupa apakah sudah tersambung | Di chat ketik `cek koneksi wirely` |
