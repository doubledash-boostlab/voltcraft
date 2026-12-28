<p align="center"><img src="web/icon.svg" alt="Logo Wirely" width="120"></p>
<h1 align="center">Wirely</h1>
<p align="center"><em>Design the home, check the stock, send the quote.</em></p>
<p align="center"><a href="README.md">English</a> · <b>Bahasa Indonesia</b></p>

Stok, quotation, dan denah smart home dalam satu program yang ditulis dengan Rust. Dipakai lewat browser, atau lewat chat di Claude Code, Claude Desktop, dan Codex. Datanya ada di project Supabase milikmu sendiri.

**Isi:** [Fungsi](#fungsi) · [Pasang](#pasang) · [Cara pakai](#cara-pakai) · [Update](#update) · [Susunan folder](#susunan-folder) · [Keamanan](#keamanan)

## Fungsi

| Bagian | Yang bisa dilakukan |
|---|---|
| Stok | Stok tiap gudang, barang masuk dan keluar, mutasi, riwayat, peringatan stok menipis |
| Data master | Barang, vendor, customer, team dan hak akses, import dari Excel/CSV |
| Quotation | Langsung atau dari denah, lihat stok gudang, status (draft, deal, hold, selesai, cancel), pembayaran, cetak PDF, keluarkan barang |
| Denah | 2D dan 3D, drag and drop lampu, saklar, dan perangkat smart home; foto sketsa jadi denah |
| Proyek | Papan tugas dengan checklist, penanggung jawab, dan tenggat |
| Order dan opname | Purchase order, terima barang, hitung fisik dan koreksi |
| Laporan | Dashboard (omset, profit, piutang, stok), export Excel, log aktivitas |
| Chat di web | Panel samping yang dijawab sesi Claude Code; ketik atau bicara (Indonesia atau Inggris) |
| Mulai cepat | Pengaturan Awal di browser dan tutorial menu saat pertama dibuka |
| Follow up | Draf email dan jadwal lewat konektor Gmail dan Calendar milikmu |

Daftar lengkap dan riwayat versi: [docs/FITUR.md](docs/FITUR.md) · [CHANGELOG.md](CHANGELOG.md)

## Pasang

### Yang dibutuhkan

- macOS atau Windows
- Akun [Supabase](https://supabase.com) (gratis)
- Claude Code, Claude Desktop, atau Codex (tidak wajib kalau hanya memakai web)

| Komputer | Keadaan |
|---|---|
| Mac chip Apple (M1 ke atas) | Sudah dibangun dan dites |
| Windows | Dibangun dan dites otomatis oleh GitHub Actions; belum dicoba di PC sungguhan |
| Mac Intel | Bangun di Mac itu; belum dites |

### Ambil programnya

Halaman unduh umum belum ada. Satu orang membangun sekali, lalu membagikan filenya:

```bash
git clone -b dev.0.0.2-rust https://github.com/doubledash-boostlab/voltcraft.git
```

- **Mac:** jalankan `bash scripts/publish.sh mac` (butuh [Rust](https://rustup.rs)). Bagikan `publish/wirely-mac.zip`.
- **Windows:** unduh `wirely-Windows` dari hasil build terbaru di halaman Actions, atau bangun dengan `cargo build --release --manifest-path rust/Cargo.toml`.

Node.js tidak dibutuhkan. Program belum ditandatangani, jadi Mac dan Windows memperingatkan saat pertama dibuka.

### Pengaturan (tanpa terminal)

1. Buka programnya. Mac: klik dua kali `pasang.command` (kalau diblokir: Pengaturan Sistem → Privasi & Keamanan → Tetap Buka). Windows: klik dua kali `pasang.cmd` (More info → Run anyway).
2. Browser membuka **Pengaturan Awal**.
3. Buat token Supabase lewat tautan di halaman itu, lalu tempel.
4. Pilih database, atau buat baru.
5. Isi nama, email, dan password, lalu klik **Pasang**.
6. Tutup penuh lalu buka lagi Claude, kemudian ketik `cek stok`.

Langkah itu membuat atau memperbarui database, membuat akun owner, mematikan pendaftaran bebas, dan memasang Wirely ke Claude serta Codex. Token dipakai sekali dan tidak disimpan; token berkuasa atas seluruh akun Supabase-mu, jadi hapus di Supabase sesudahnya. Halaman pengaturan ini sudah dites dengan Supabase tiruan, belum dengan akun sungguhan.

<details>
<summary><b>Pengaturan manual (tanpa token)</b></summary>

1. Buat project di supabase.com.
2. Tempel seluruh isi [supabase/setup.sql](supabase/setup.sql) di SQL Editor, lalu Run.
3. Authentication → Add user. **Wajib:** matikan *Allow new users to sign up*, karena hak akses dicocokkan lewat email.
4. Jadikan dirimu owner: `insert into members(email, name, role) values ('email@kamu.com', 'Nama Kamu', 'owner');`
5. Jalankan `bin/wirely setup`, lalu `bin/wirely connect` dengan Project URL dan anon key (jangan `service_role`).

Khusus Codex: `codex mcp add wirely -- ~/.wirely/bin/wirely mcp`
</details>

Panduan bertahap: [docs/PASANG.md](docs/PASANG.md).

## Cara pakai

**Web:** buka programnya, atau minta Claude `buka web wirely`.

**Chat di Claude atau Codex:**

```text
cek stok downlight
masuk 10 pcs DEMO-DL9
buatkan quotation 5 downlight untuk Pak Budi
buat denah kamar 3x4 dengan 4 downlight
progres proyek Rumah Budi
omset dan profit tahun ini
```

**Analisa, Excel, dan bantuan:** halaman Analisa punya sepuluh rumus siap klik dan saran penjualan; tiap tabel bisa diunduh ke Excel atau CSV; halaman Bantuan menunjukkan mulai dari mana. Skill baru: audit, reporting, presentasi, penjualan, bantuan.

**Chat di dalam web:** ketuk tab Wirely di tepi kanan. Wirely menjalankan Claude Code milikmu di belakang layar (Sonnet, hanya dengan alat Wirely: tanpa terminal dan file), lalu titiknya jadi hijau. Jawabannya memakai akunmu dan memakan jatah pemakaian; tanpa API key. Perubahan data baru jalan sesudah kamu menekan **Setujui**, dan chat ini tidak bisa membaca atau membuat file. Tombol mikrofon mengubah suara jadi teks memakai layanan suara browser (Chrome mengirim suara ke Google); baca dulu teksnya, baru kirim. Sesi berhenti menunggu setelah 20 menit tanpa pertanyaan.

**Beberapa komputer dan orang:** semua yang tersambung ke project Supabase yang sama melihat data yang sama. Satu orang satu akun (halaman Team dan user Supabase) supaya log menyebut siapa yang mengubah. Pakai versi yang sama di semua komputer.

**Dari HP (khusus pemilik):** sambungkan konektor Supabase di claude.ai, jalankan `bin/wirely hp`, lalu unggah `Documents/Wirely/wirely-hp.zip` sebagai skill. Konektor itu punya akses penuh ke database, jadi pakai hanya untuk pemilik.

## Update

Ambil kode terbaru, bangun lagi, tutup Claude, lalu jalankan `bin/wirely setup`. Untuk database, buka **Pengaturan → Sambungan database** (atau jalankan lagi `setup.sql`). Data tidak dihapus.

## Susunan folder

```text
voltcraft/
├── rust/              program (satu file jadi)
│   ├── src/           server web, alat Claude, Pengaturan Awal, login, Excel
│   ├── tests/         tes dengan Supabase tiruan
│   └── tools.json     32 alat chat
├── web/               tampilan web, dibungkus di dalam program
│   ├── pages/         satu file per halaman
│   ├── components/    tabel, form, menu, chat, tutorial
│   ├── domain/        perhitungan dan aturan (tanpa kode tampilan)
│   ├── editor/        denah 2D dan 3D
│   ├── core/          panggilan server, tema
│   └── styles/        CSS
├── skills/            17 panduan cara Claude mengerjakan tiap tugas
├── supabase/
│   ├── migrations/    perubahan database, berurutan
│   └── setup.sql      semuanya dalam satu file, aman dijalankan ulang
├── hp/                skill untuk HP
├── scripts/           membangun dan membungkus program
├── docs/              panduan pasang dan riwayat fitur
└── .claude-plugin/, .codex-plugin/    daftar plugin
```

Untuk pengembang: jalankan `cargo test` di folder `rust/`. Sesudah mengubah migrasi, susun ulang `setup.sql` dengan `WRITE_SQL=1 cargo test setup_sql`. Tesnya untuk program; aturan database belum dites di branch ini.

## Keamanan

- Jangan pernah mengunggah `config.json`, password, token, atau kunci `service_role`.
- Web hanya bisa dibuka dari komputermu sendiri, lewat link yang diberikan program.
- Untuk menyesuaikan Wirely bagi organisasimu, fork repo ini.

Pindah dari VoltCraft (nama lama): hapus plugin lama kalau masih ada, lalu pasang seperti di atas. Setelan di `~/.voltcraft` tetap dipakai.
