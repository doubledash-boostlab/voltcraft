# VoltCraft

*Design the home, check the stock, send the quote.*

**Stok, quotation, dan denah smart home dalam satu plugin untuk Claude Code dan Codex.** Dipakai lewat chat atau web.

## Fungsi

| Fungsi | Yang bisa dilakukan |
|---|---|
| Stok | Cek stok, barang masuk dan keluar, pindah antar gudang, riwayat, peringatan stok menipis |
| Data master | Barang, vendor, customer, team dan hak akses, import dari Excel/CSV |
| Quotation | Cek barang dan aksesoris, buat dan revisi penawaran, status, pembayaran, cetak PDF |
| Denah 2D/3D | Gambar ruangan, drag and drop lampu, saklar, dan perangkat smart home, lalu jadikan quotation |
| Sketsa ke denah | Kirim foto gambar tangan untuk diubah menjadi denah |
| Dashboard | Ringkasan stok, penjualan, dan piutang |
| Export | Laporan ke Excel |
| Follow up | Draf email dan jadwal pasang lewat konektor Gmail dan Calendar milikmu |

## Kebutuhan

- [Node.js](https://nodejs.org) 20 atau lebih baru
- Claude Code atau Codex
- Akun [Supabase](https://supabase.com), hanya bila dipakai bersama tim

## Install

Perintah di bawah memakai repo `doubledash-boostlab/voltcraft`.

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
3. Di halaman Dashboard, klik **Muat data contoh** untuk mencoba. Harganya karangan.

Contoh perintah chat:

```text
cek stok downlight
masuk 10 pcs DEMO-DL9
buatkan quotation 5 downlight untuk Pak Budi
buat denah kamar 3x4 dengan 4 downlight
ringkasan hari ini
```

## Setup untuk tim

Tanpa setup, data hanya tersimpan di komputermu. Supaya dipakai bersama, sambungkan ke Supabase: ikuti [docs/PASANG.md](docs/PASANG.md).

Jangan pernah mengunggah `config.json`, password, atau kunci `service_role` ke GitHub.
