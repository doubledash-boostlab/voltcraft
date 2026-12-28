# Catatan perubahan

Ringkasan semua versi ada di [docs/FITUR.md](docs/FITUR.md).

## 0.6.0 (branch dev.0.0.2-rust)

- Halaman Analisa: sepuluh rumus siap klik, saran penjualan, dan unduhan Excel multi-sheet.
- Tombol Excel, CSV, dan Simpan ke sheet di tabel.
- Halaman Bantuan, info Tentang, tutorial diperbarui.
- Layar pembuka, ornamen batik kawung, judul bertitik.
- Skill baru: audit, reporting, presentasi, penjualan, bantuan. Skill HP bisa membuat file Excel.

## 0.5.0 (branch dev.0.0.2-rust)

### Baru
- **Pengaturan Awal** di browser, tanpa terminal: tempel token Supabase, pilih atau buat database, isi akun. Database dibuat atau diperbarui, akun owner dibuat, pendaftaran bebas dimatikan, lalu Wirely dipasang ke Claude dan Codex. Token tidak disimpan. Bisa dibuka lagi dari Pengaturan > Sambungan database untuk memperbarui.
- Logo dan ikon baru.
- Menu samping bisa diciutkan jadi ikon.
- Chat tersambung otomatis: membuka panel menjalankan Claude Code di belakang layar (hanya alat Wirely), dengan tanda hijau, kuning, atau merah. Perubahan data dari chat ini baru jalan sesudah tombol Setujui ditekan; chat ini tidak bisa membaca atau membuat file.
- Tutorial menu saat pertama kali membuka web, bisa diulang dari Pengaturan.
- Chat: tombol bicara (suara jadi teks, bahasa mengikuti ID atau EN), tab chat baru di tepi kanan.

### Berubah
- `wirely setup` sekarang juga mendaftarkan alat ke Codex.

## 0.4.0 (branch dev.0.0.2-rust)

### Berubah
- Server ditulis ulang dalam Rust: satu program (`wirely` / `wirely.exe`) berisi web, alat chat, dan skill. Server JavaScript dihapus di branch ini.
- Hanya Supabase. Database lokal (PGlite) dan pasang tabel otomatis lewat `db_url` tidak ada lagi: jalankan `supabase/setup.sql` di SQL Editor.
- Pasang lewat `npm run build` lalu `bin/wirely setup`. `npm run connect` diganti `wirely connect`. Setelan lama (`config.json`) tetap terbaca.

- Tidak ada Node.js lagi: tes, penyusun `setup.sql`, dan paket skill HP (`wirely hp`) ditulis dalam Rust; `bash scripts/publish.sh` membuat folder `publish/`. Tes aturan database (PGlite) ikut terhapus di branch ini.

### Baru
- Tombol salin untuk perintah penjaga chat.
- Panel **Chat** yang meluncur dari kanan di web, dijawab sesi Claude Code yang diminta `jaga chat wirely` (tool `tunggu_chat` dan `jawab_chat`, skill `chat`).

- Skill HP: denah bisa dilihat, dibuat atau diubah (juga dari foto), dan diunduh sebagai gambar SVG per lantai plus daftar barang Excel. Tampilan 3D tetap di web.
- `npm run hp` membungkus skill HP menjadi `data-saya/wirely-hp.zip`. Pasang ulang zip itu di claude.ai untuk mendapat fitur denah.

## 0.3.17

### Baru
- Avatar anggota: 20 pilihan sesuai peran kerja, atau huruf awal nama.
  - Kantor: Pemilik, Admin, Manajer, Sales, Kasir, Keuangan, Pembelian.
  - Gudang: Gudang, Stok, Opname, Pengiriman.
  - Lapangan: Proyek, Teknisi, Listrik, Instalasi, Smart home, Testcom / QC.
  - Desain dan bantuan: Desain, Arsitek, Support.
- Diganti lewat Team (klik anggota) atau Pengaturan (Ubah profil). Mengubah anggota lain hanya bisa oleh owner atau admin sesuai hak akses Team.

### Perbaikan
- Windows: Windows PowerShell tidak lagi mewarisi `PSModulePath` dari PowerShell 7, yang membuat password gagal disimpan.

### Cara memperbarui
1. Perbarui plugin.
2. Database: jalankan `supabase/setup.sql` di SQL Editor (migrasi 0015, menambah kolom `avatar`). Komputer pemilik yang memakai connection string memasangnya sendiri. Sebelum dipasang, pilihan avatar tidak muncul.

## 0.3.16

- Windows: password yang disimpan dicoba dibuka lagi sebelum dipakai.
- Tes otomatis brankas sistem di Windows dan macOS (GitHub Actions), memakai nilai uji saja.

## 0.3.15

- Program brankas sistem dipanggil lewat lokasi lengkapnya, supaya program palsu bernama sama tidak bisa menerima password.
- `npm run connect` memberi tahu setiap rahasia yang tidak masuk brankas, termasuk connection string.

## 0.3.14

### Tampilan
- Halaman Pengaturan baru: kartu profil dengan sampul, daftar berkelompok, dan bagian Tentang.
- Tema terang dan gelap. Bahasa dan tema langsung ganti di barisnya.
- Jarak kartu anggota di halaman Team diperlebar.

### Kinerja
- Quotation, PO, dan opname mengambil 200 data terbaru dari database, dengan tombol "Muat data lebih lama". Cari, filter, dan Export mencakup yang sudah dimuat.

### Keamanan
- Password dan connection string disimpan di brankas sistem (Keychain di macOS, DPAPI di Windows, secret-tool di Linux), bukan di `config.json`. Versi Windows dan Linux belum diuji.
- Perubahan lewat SQL langsung tercatat di log dengan tanda "sql langsung".
- Log tidak bisa diubah, dikosongkan, atau diisi manual lewat perintah SQL biasa. Pemilik database masih bisa mematikan pengunci dengan sengaja.
- Skill HP dilarang menghapus data dan log atau mematikan pengunci.
- Fungsi pembantu di database dikeraskan (`search_path`).

### Cara memperbarui
1. Perbarui plugin di **semua** Claude dan Codex yang berbagi komputer. Versi lama tidak bisa membaca password di brankas.
2. Database: jalankan `supabase/setup.sql` di SQL Editor (migrasi 0012 sampai 0014). Komputer pemilik yang memakai connection string memasangnya sendiri.
3. Jalankan `npm run connect` sekali untuk memindahkan password ke brankas.
4. Skill HP: unggah ulang skill versi terbaru ke claude.ai.
