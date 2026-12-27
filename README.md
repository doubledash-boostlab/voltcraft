# Wirely

**Bahasa Indonesia** · [English](README.en.md)

*Design the home, check the stock, send the quote.*

Stok, quotation, dan denah smart home dalam satu plugin untuk Claude Code dan Codex. Dipakai lewat chat atau browser.

> Bahasa utama Wirely adalah **Indonesia**. Web juga tersedia dalam **English** (**Pengaturan → Bahasa / Language**); skill dan contoh perintah chat ditulis dalam bahasa Indonesia. Tema web bisa terang, gelap, atau ikut sistem (**Pengaturan → Tema**).
>
> Wirely sebelumnya bernama VoltCraft. Nama teknis di perintah, folder, dan repo tetap `voltcraft`.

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

- [Node.js](https://nodejs.org) 20 atau lebih baru
- Claude Code atau Codex
- Akun [Supabase](https://supabase.com), hanya bila dipakai bersama tim

## Install

### Claude Code

```bash
claude plugin marketplace add doubledash-boostlab/voltcraft
```
```bash
claude plugin install wirely@wirely
```

### Codex

```bash
codex plugin marketplace add doubledash-boostlab/voltcraft
```
```bash
codex plugin add wirely@wirely
```

## Siapkan Supabase dulu (sekali saja)

Tanpa langkah ini plugin tetap jalan, tetapi data hanya tersimpan di komputermu.

1. Buat project di [supabase.com](https://supabase.com).
2. Authentication → Add user (email dan password). **Wajib:** matikan *Allow new users to sign up*, karena hak akses dicocokkan lewat email.
3. Di chat ketik `sambungkan wirely ke supabase`, lalu jalankan perintah yang diberikan di terminal. Isi:
   - Project URL dan anon key (Project Settings → API; jangan `service_role`)
   - email dan password user tadi
   - connection string dari tombol **Connect** → **Session pooler**, lalu password database
   - file sertifikat SSL (Database Settings → SSL → Download); seret filenya ke terminal
4. Mulai sesi baru.

Selesai. Tabel dipasang dan diperbarui otomatis, tanpa SQL Editor.

**Laptop kedua, akun yang sama:** pasang plugin, jalankan langkah 3 dengan URL, key, email, dan password yang sama, connection string dikosongkan. Kedua laptop melihat data yang sama. Claude Code dan Codex di satu laptop cukup disambungkan sekali.

Anggota tim lain: tambah di halaman **Team**, buat user-nya di Supabase, lalu langkah 3 dengan akun mereka, tanpa connection string. Connection string memberi akses penuh ke database, jadi hanya untuk pemilik project.

Rincian: [docs/PASANG.md](docs/PASANG.md).

## Mulai

1. Buka sesi baru.
2. Ketik `buka web wirely`. Pemakaian pertama perlu internet dan sekitar satu menit.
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

Plugin berjalan di komputer. Untuk chat dari aplikasi Claude di HP, sambungkan konektor **Supabase** di claude.ai lalu unggah skill di `hp/wirely-hp/` (ganti dulu `PROJECT_ID` dan `EMAIL`, lalu zip foldernya). Konektor itu punya akses penuh ke database, jadi pakai hanya untuk akun pemilik dan baca setiap permintaan izin. Anggota tim memakai web atau plugin. Denah, export Excel, dan import file butuh komputer.

Pindah dari VoltCraft (nama lama): hapus plugin lama sekali, lalu pasang seperti di atas. Setelan di `~/.voltcraft` tetap dipakai.

```bash
claude plugin uninstall voltcraft@voltcraft
```

```bash
claude plugin marketplace remove voltcraft
```

## Update

### Claude Code

```bash
claude plugin marketplace update wirely
```
```bash
claude plugin update wirely@wirely
```

### Codex

```bash
codex plugin marketplace upgrade wirely
```
```bash
codex plugin add wirely@wirely
```

Supabase dengan `db_url` diperbarui otomatis. Tanpa `db_url`, jalankan lagi [supabase/setup.sql](supabase/setup.sql) di SQL Editor; data tidak dihapus.

## Keamanan

Jangan pernah mengunggah `config.json`, password, atau kunci `service_role`. Untuk menyesuaikan tampilan bagi organisasimu, fork repo ini lalu pasang dari fork tersebut.
