---
name: kembangkan
description: Gunakan saat pengguna mau menambah atau mengubah fitur Wirely (simbol denah, perabot, halaman web, kolom, aksi, tool chat, skill). Contoh "tambah simbol AC cassette", "tambah halaman purchase order".
---

# Mengembangkan Wirely

Folder plugin adalah dua tingkat di atas file ini. Kerjakan di salinan repo milik pengguna (hasil `git clone`), bukan di cache plugin.

## Peta

| Mau ubah | File |
|---|---|
| Simbol listrik / smart home | `web/editor/denah.js` → `SYMBOLS` (satu baris per simbol) |
| Perabot | `web/editor/denah.js` → `FURNITURE` (nama, lebar, panjang, tinggi meter) |
| Perilaku denah 2D/3D | `web/editor/denah.js` |
| Halaman web | `web/pages/` (satu file per halaman); daftarkan di `web/app.js` (`PAGES`) dan `web/components/menu.js` |
| Komponen | `web/components/`: `grid` + `column-filter` (tabel), `form`, `popup`, `line-table` (barang quotation), `page`, `menu`, `chart` |
| Aturan bisnis tanpa layar (hitungan, validasi, laporan) | `web/domain/`; logika tanpa layar |
| Koneksi server | `web/core/api.js` |
| Tampilan | `web/styles/` (warna dan font di `tokens.css`) |
| Aturan data, hak akses, hitungan | `supabase/migrations/` (fungsi `rc`) |
| Tool chat | `rust/tools.json` (daftar) dan `rust/src/mcp.rs` (tool gabungan) |
| Server web, chat, login, pemasang | `rust/src/` |
| Alur chat | `skills/<nama>/SKILL.md` |

Simbol atau perabot baru juga harus ditambahkan ke keterangan tool `simpan_denah` di `rust/tools.json`.

## Aturan

1. Perubahan database sesudah dipakai: JANGAN edit migrasi lama. Buat file baru `supabase/migrations/000N_nama.sql` (`alter table ...`, `create or replace function ...`). Lalu `WRITE_SQL=1 cargo test setup_sql` (di folder `rust/`) untuk memperbarui `supabase/setup.sql`. Di Supabase jalankan `setup.sql` di SQL Editor.
2. Fitur data baru = aksi di `rc()` + tool di `rust/tools.json` + halaman bila perlu + skill. Cek peran dengan `rc_need`.
3. Stok dan log tidak boleh diubah atau dihapus; koreksi lewat baris baru.
4. Jalankan `cargo test` di folder `rust/`, lalu cek di browser lewat `bin/wirely web`. Web dibungkus di dalam program: sesudah mengubah `web/` atau `skills/`, jalankan `bash scripts/publish.sh mac` lagi.
5. Naikkan `version` di `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`, `rust/Cargo.toml`, dan `web/version.js`.
6. Jangan commit `config.json`, `data-saya/`, atau kunci apa pun. Commit dan push hanya bila diminta.
