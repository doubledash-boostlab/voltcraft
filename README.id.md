# Wirely

[English](README.md) · **Bahasa Indonesia**

*Design the home, check the stock, send the quote.*

Stok, quotation, dan denah smart home dalam satu plugin untuk Claude Code dan Codex. Dipakai lewat chat atau browser.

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
| Follow up | Draf email dan jadwal pasang lewat konektor Gmail dan Calendar milikmu |

Daftar fitur lengkap dan riwayat versi: [docs/FITUR.md](docs/FITUR.md). Dari chat juga bisa minta laporan stok harian, audit kesalahan pencatatan, barang paling laku, dan quotation dari proyek serupa.

## Kebutuhan

- macOS atau Windows
- Claude Code, Claude Desktop, atau Codex
- Project [Supabase](https://supabase.com)
- Untuk membangun dari kode: [Rust](https://rustup.rs) (dan Docker, hanya untuk membangun program Windows dari Mac)

## Install

Wirely adalah satu program. Web, alat untuk Claude, dan skill ada di dalamnya.

```bash
bash scripts/publish.sh mac
```
```bash
bin/wirely setup
```

`setup` menyalin program ke `~/.wirely/bin`, memasang skill, dan mendaftarkannya ke Claude Code serta Claude Desktop (setelan Desktop lama disimpan sebagai `.bak`). Sesudahnya tutup penuh lalu buka lagi Claude. Untuk Codex:

```bash
codex mcp add wirely -- ~/.wirely/bin/wirely mcp
```

Lalu sambungkan ke database; password kamu ketik sendiri di terminal:

```bash
~/.wirely/bin/wirely connect
```

Program belum ditandatangani, jadi macOS dan Windows memperingatkan saat membuka salinan hasil unduhan.

**Chat di dalam app:** tekan tombol **Chat** di kanan bawah web, lalu di sesi Claude Code ketik `jaga chat wirely`. Sesi itu yang menjawab, memakai akun Claude kamu (tanpa API key).

## Siapkan Supabase dulu (sekali saja)

1. Buat project di [supabase.com](https://supabase.com).
2. Tempel seluruh isi [supabase/setup.sql](supabase/setup.sql) di SQL Editor, lalu Run.
3. Authentication → Add user (email dan password). **Wajib:** matikan *Allow new users to sign up*, karena hak akses dicocokkan lewat email.
4. Daftarkan dirimu sebagai owner di SQL Editor: `insert into members(email, name, role) values ('email@kamu.com', 'Nama Kamu', 'owner');`
5. Jalankan `~/.wirely/bin/wirely connect`, lalu isi Project URL dan anon key (Project Settings → API; jangan `service_role`), kemudian email dan password tadi.

**Laptop kedua, akun yang sama:** pasang dan sambungkan dengan nilai yang sama. Kedua laptop melihat data yang sama.

Anggota tim lain: tambah di halaman **Team** dan buat user-nya di Supabase; mereka menyambungkan dengan akun sendiri.

Rincian: [docs/PASANG.md](docs/PASANG.md).

## Mulai

1. Buka sesi baru.
2. Ketik `buka web wirely`.
3. Buka link lengkap yang diberikan.
4. Di Dashboard, klik **Muat data contoh**. Harga contoh adalah karangan.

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
stok proyek Q2601-001 cukup tidak?
order kekurangan untuk Q2601-001
omset dan profit tahun ini
```

## Dipakai bersama

Semua komputer dan aplikasi yang tersambung ke project Supabase yang sama melihat data yang sama, baik Claude Code, Codex, maupun web.

- **Satu orang satu akun** (halaman Team dan user Supabase), supaya log menyebut siapa yang mengubah.
- **Log aktivitas** menampilkan akun, waktu, dan asalnya: web, atau chat beserta nama aplikasinya.
- **Data terbaru:** chat selalu membaca data langsung. Di web, klik **Muat ulang**.
- **Tidak saling menimpa diam-diam:** kalau orang lain sudah merevisi quotation lebih dulu, versi lamamu ditolak. Muat ulang, lalu ulangi perubahan. Draft purchase order dan tugas memakai simpanan terakhir.
- Pakai versi plugin yang sama di semua komputer.

## Dari HP (khusus pemilik)

Plugin berjalan di komputer. Untuk chat dari aplikasi Claude di HP, sambungkan konektor **Supabase** di claude.ai lalu jalankan `bin/wirely hp` di komputer dan unggah `Documents/Wirely/wirely-hp.zip` yang dihasilkan (URL project dan email terisi dari setelan; password tidak ikut). Dari HP denah bisa dilihat, dibuat (juga dari foto), dan diunduh sebagai gambar SVG dan daftar barang Excel; untuk mengunduh, eksekusi kode di claude.ai harus aktif. Konektor itu punya akses penuh ke database, jadi pakai hanya untuk akun pemilik dan baca setiap permintaan izin. Anggota tim memakai web atau plugin. Tampilan 3D, export Excel, dan import file butuh komputer.

Pindah dari VoltCraft (nama lama): hapus plugin lama sekali, lalu pasang seperti di atas. Setelan di `~/.voltcraft` tetap dipakai.

```bash
claude plugin uninstall voltcraft@voltcraft
```

```bash
claude plugin marketplace remove voltcraft
```

## Update

Ambil kode baru, jalankan `bash scripts/publish.sh mac`, tutup Claude, lalu `bin/wirely setup`. Jalankan lagi [supabase/setup.sql](supabase/setup.sql) di SQL Editor; data tidak dihapus.

## Keamanan

Jangan pernah mengunggah `config.json`, password, atau kunci `service_role`. Untuk menyesuaikan tampilan bagi organisasimu, fork repo ini lalu pasang dari fork tersebut.
