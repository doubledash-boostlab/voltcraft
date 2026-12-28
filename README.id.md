# Wirely

[English](README.md) · **Bahasa Indonesia**

*Design the home, check the stock, send the quote.*

Stok, quotation, dan denah smart home dalam satu program yang ditulis dengan Rust. Dipakai lewat browser, atau lewat chat di Claude Code, Claude Desktop, dan Codex.

## Fungsi

| Fungsi | Yang bisa dilakukan |
|---|---|
| Stok | Cek stok, barang masuk dan keluar, pindah antar gudang, riwayat, peringatan stok menipis |
| Data master | Barang, vendor, customer, team dan hak akses, import dari Excel/CSV |
| Quotation | Buat penawaran dari denah (satu lantai atau semua), lihat stok tiap gudang, status (draft, deal, hold, selesai, cancel), pembayaran, cetak PDF |
| Denah 2D/3D | Gambar ruangan, drag and drop lampu, saklar, dan perangkat smart home, lalu jadikan quotation |
| Sketsa ke denah | Kirim foto gambar tangan untuk diubah menjadi denah |
| Papan proyek | Lihat tiap proyek sudah sampai mana: kolom tugas, checklist, penanggung jawab, tenggat |
| Dashboard | Omset, profit bersih, piutang, quotation per status, stok per grup |
| Pengerjaan | Deal otomatis jadi tugas proyek; keluarkan barang dari gudang pilihan, mutasi atau order bila stok kurang. Quotation bisa langsung atau dari denah, dan barang bisa keluar langsung dari quotation. |
| Tabel | Filter kolom seperti Excel dan export Excel |
| Order barang | Purchase order ke vendor dari chat atau web, terima barang, data order |
| Stok opname | Hitung fisik gudang, lihat selisih, koreksi |
| Export | Laporan stok, order, opname, vendor, customer ke Excel; tersimpan di `Documents/Wirely` |
| Chat di app | Panel yang meluncur dari kanan; dijawab sesi Claude Code di komputermu |
| Follow up | Draf email dan jadwal pasang lewat konektor Gmail dan Calendar milikmu |

Daftar fitur lengkap dan riwayat versi: [docs/FITUR.md](docs/FITUR.md). Dari chat juga bisa minta laporan stok harian, audit kesalahan pencatatan, barang paling laku, dan quotation dari proyek serupa.

## Kebutuhan

- macOS atau Windows
- Claude Code, Claude Desktop, atau Codex
- Project [Supabase](https://supabase.com)
- Untuk membangun: [Rust](https://rustup.rs). Node.js tidak dibutuhkan.

| Komputer | Keadaan |
|---|---|
| Mac chip Apple (M1 ke atas) | Sudah dibangun dan dites |
| Windows | Dibangun dan dites otomatis oleh GitHub Actions; belum dicoba di PC sungguhan |
| Mac Intel | Bangun di Mac itu; belum dites |

## Install

Ambil kodenya:

```bash
git clone -b dev.0.0.2-rust https://github.com/doubledash-boostlab/voltcraft.git
```

**Mac.** Bangun, lalu pasang:

```bash
bash scripts/publish.sh mac
```
```bash
bin/wirely setup
```

Perintah pertama juga membuat `publish/wirely-mac.zip`. Kirim file itu ke Mac lain lalu jalankan `bash pasang.command` di folder hasil ekstrak; di sana tidak perlu Rust.

**Windows.** Unduh `wirely-Windows` dari hasil build terbaru di halaman Actions lalu jalankan `wirely.exe setup`, atau bangun sendiri:

```bash
cargo build --release --manifest-path rust/Cargo.toml
```
```bash
rust\target\release\wirely.exe setup
```

`setup` menyalin program ke `~/.wirely/bin`, memasang skill untuk Claude Code, dan mendaftarkan alatnya ke Claude Code serta Claude Desktop (setelan Desktop lama disimpan sebagai `.bak`). Sesudahnya tutup penuh lalu buka lagi Claude. Untuk Codex (alatnya saja, tanpa skill):

```bash
codex mcp add wirely -- ~/.wirely/bin/wirely mcp
```

Program belum ditandatangani, jadi macOS dan Windows memperingatkan saat membuka salinan hasil unduhan.

## Cara termudah: tanpa terminal

1. Buat akun gratis di [supabase.com](https://supabase.com).
2. Buka program Wirely (Mac: `pasang.command`, Windows: `pasang.cmd`). Browser membuka **Pengaturan Awal**.
3. Klik **Buat token**, salin dari Supabase, lalu tempel di halaman itu.
4. Pilih database, atau buat baru.
5. Isi nama, email, dan password, lalu klik **Pasang**.

Database dibuat atau diperbarui, akun owner dibuat, pendaftaran bebas dimatikan, dan Wirely dipasang ke Claude serta Codex. Token dipakai sekali dan tidak disimpan. Token itu berkuasa atas seluruh akun Supabase-mu, jadi boleh dihapus di Supabase sesudahnya. Memperbarui database nanti: Pengaturan > Sambungan database.

Pengaturan ini sudah dites dengan Supabase tiruan, belum dengan akun sungguhan.

## Siapkan Supabase manual (cara lain)

1. Buat project di [supabase.com](https://supabase.com).
2. Tempel seluruh isi [supabase/setup.sql](supabase/setup.sql) di SQL Editor, lalu Run.
3. Authentication → Add user (email dan password). **Wajib:** matikan *Allow new users to sign up*, karena hak akses dicocokkan lewat email.
4. Daftarkan dirimu sebagai owner di SQL Editor: `insert into members(email, name, role) values ('email@kamu.com', 'Nama Kamu', 'owner');`
5. Jalankan `~/.wirely/bin/wirely connect`, lalu isi Project URL dan anon key (Project Settings → API; jangan `service_role`), kemudian email dan password tadi.

**Laptop kedua, akun yang sama:** pasang dan sambungkan dengan nilai yang sama. Kedua laptop melihat data yang sama.

Anggota tim lain: tambah di halaman **Team** dan buat user-nya di Supabase; mereka menyambungkan dengan akun sendiri.

Rincian: [docs/PASANG.md](docs/PASANG.md).

## Mulai

1. Sambungkan ke database (sekali); password kamu ketik sendiri:
   ```bash
   ~/.wirely/bin/wirely connect
   ```
2. Buka web: klik dua kali programnya, atau ketik `buka web wirely` di sesi Claude yang baru.
3. Di database percobaan yang masih kosong, boleh klik **Muat data contoh** di Dashboard. Harga contoh karangan; jangan dimuat ke data asli.

Contoh perintah chat:

```text
cek stok downlight
order 20 downlight ke vendor PT Contoh
kasih data order dalam Excel
mulai opname gudang UTAMA
masuk 10 pcs DEMO-DL9
buatkan quotation 5 downlight untuk Pak Budi
buat denah kamar 3x4 dengan 4 downlight
ringkasan hari ini
progres proyek Rumah Budi
quotation dari denah Rumah Budi lantai 2
order kekurangan untuk Q2601-001
omset dan profit tahun ini
```

## Chat di dalam app

Tekan tombol **Chat** di kanan bawah web. Web tidak memanggil Claude sendiri: sesi Claude Code yang menunggu pertanyaanmu dan menjawab dengan akunmu, jadi tidak perlu API key.

- Sesudah `setup`: buka sesi Claude Code, ketik `jaga chat wirely`.
- Tanpa `setup` (Mac): klik **Salin perintah Terminal** di panel, lalu tempel di terminal.

Sesi berhenti menunggu setelah 20 menit tanpa pertanyaan. Percakapan hilang saat program ditutup.

## Dipakai bersama

Semua komputer dan aplikasi yang tersambung ke project Supabase yang sama melihat data yang sama, baik Claude Code, Codex, maupun web.

- **Satu orang satu akun** (halaman Team dan user Supabase), supaya log menyebut siapa yang mengubah.
- **Log aktivitas** menampilkan akun, waktu, dan asalnya: web, atau chat beserta nama aplikasinya.
- **Data terbaru:** chat selalu membaca data langsung. Di web, klik **Muat ulang**.
- **Tidak saling menimpa diam-diam:** kalau orang lain sudah merevisi quotation lebih dulu, versi lamamu ditolak. Muat ulang, lalu ulangi perubahan. Draft purchase order dan tugas memakai simpanan terakhir.
- Pakai versi plugin yang sama di semua komputer.

## Dari HP (khusus pemilik)

Plugin berjalan di komputer. Untuk chat dari aplikasi Claude di HP, sambungkan konektor **Supabase** di claude.ai lalu jalankan `bin/wirely hp` di komputer dan unggah `Documents/Wirely/wirely-hp.zip` yang dihasilkan (URL project dan email terisi dari setelan; password tidak ikut). Dari HP denah bisa dilihat, dibuat (juga dari foto), dan diunduh sebagai gambar SVG dan daftar barang Excel; untuk mengunduh, eksekusi kode di claude.ai harus aktif. Konektor itu punya akses penuh ke database, jadi pakai hanya untuk akun pemilik dan baca setiap permintaan izin. Anggota tim memakai web atau plugin. Tampilan 3D, export Excel, dan import file butuh komputer.

Pindah dari VoltCraft (nama lama): hapus plugin lama kalau masih ada, lalu pasang seperti di atas. Setelan di `~/.voltcraft` tetap dipakai.

```bash
claude plugin uninstall voltcraft@voltcraft
```

```bash
claude plugin marketplace remove voltcraft
```

## Update

Ambil kode baru, bangun lagi, tutup Claude, lalu jalankan `setup` lagi (Claude memakai salinan di `~/.wirely/bin`). Jalankan lagi [supabase/setup.sql](supabase/setup.sql) di SQL Editor; data tidak dihapus.

## Folder

| Folder | Isi |
|---|---|
| `rust/` | Program: server web, alat Claude, login, pemasang |
| `web/` | Tampilan web, dibungkus di dalam program |
| `skills/` | Cara Claude mengerjakan tiap tugas |
| `hp/` | Skill untuk HP |
| `supabase/` | Penyiapan database |
| `scripts/` | Pembuat paket |

Jalankan tes dengan `cargo test` di folder `rust/`. Tesnya untuk program; aturan database belum dites di branch ini.

## Keamanan

Jangan pernah mengunggah `config.json`, password, atau kunci `service_role`. Untuk menyesuaikan tampilan bagi organisasimu, fork repo ini lalu pasang dari fork tersebut.
