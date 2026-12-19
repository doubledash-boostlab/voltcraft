# VoltCraft

[English](README.md) · **Bahasa Indonesia**

*Design the home, check the stock, send the quote.*

Stok, quotation, dan denah smart home dalam satu plugin untuk Claude Code dan Codex. Dipakai lewat chat atau browser.

## Fungsi

| Fungsi | Yang bisa dilakukan |
|---|---|
| Stok | Cek stok, barang masuk dan keluar, pindah antar gudang, riwayat, peringatan stok menipis |
| Data master | Barang, vendor, customer, team dan hak akses, import dari Excel/CSV |
| Quotation | Cek barang dan aksesoris, buat dan revisi penawaran, status, pembayaran, cetak PDF |
| Denah 2D/3D | Gambar ruangan, drag and drop lampu, saklar, dan perangkat smart home, lalu jadikan quotation |
| Sketsa ke denah | Kirim foto gambar tangan untuk diubah menjadi denah |
| Papan proyek | Lihat tiap proyek sudah sampai mana: kolom tugas, checklist, penanggung jawab, tenggat |
| Dashboard | Ringkasan stok, penjualan, dan piutang |
| Export | Laporan ke Excel |
| Follow up | Draf email dan jadwal pasang lewat konektor Gmail dan Calendar milikmu |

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
claude plugin install voltcraft@voltcraft
```

### Codex

```bash
codex plugin marketplace add doubledash-boostlab/voltcraft
```
```bash
codex plugin add voltcraft@voltcraft
```

## Mulai

1. Buka sesi baru.
2. Ketik `buka web voltcraft`. Pemakaian pertama perlu internet dan sekitar satu menit.
3. Buka link lengkap yang diberikan.
4. Di Dashboard, klik **Muat data contoh**. Harga contoh adalah karangan.

Contoh perintah chat:

```text
cek stok downlight
masuk 10 pcs DEMO-DL9
buatkan quotation 5 downlight untuk Pak Budi
buat denah kamar 3x4 dengan 4 downlight
ringkasan hari ini
progres proyek Rumah Budi
```

## Setup untuk tim (Supabase)

Tanpa setup, data hanya tersimpan di komputermu. Supaya dipakai bersama, ikuti [docs/PASANG.md](docs/PASANG.md). Ringkasnya:

1. Buat project Supabase dan jalankan semua file di [supabase/migrations](supabase/migrations) berurutan.
2. Daftarkan dirimu sebagai owner dan buat akunnya di Authentication.
3. **Wajib:** matikan pendaftaran umum di Supabase. Hak akses dicocokkan lewat email.
4. Buat sendiri `~/.voltcraft/config.json`.

Tiap organisasi memakai project Supabase sendiri, jadi data antar organisasi tidak tercampur.

## Update

### Claude Code

```bash
claude plugin marketplace update voltcraft
```
```bash
claude plugin update voltcraft@voltcraft
```

### Codex

```bash
codex plugin marketplace upgrade voltcraft
```
```bash
codex plugin add voltcraft@voltcraft
```

Kalau tim sudah memakai Supabase, jalankan file baru di [supabase/migrations](supabase/migrations) lewat SQL Editor setelah update.

## Keamanan

Jangan pernah mengunggah `config.json`, password, atau kunci `service_role`. Untuk menyesuaikan tampilan bagi organisasimu, fork repo ini lalu pasang dari fork tersebut.
