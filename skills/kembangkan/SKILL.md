---
name: kembangkan
description: Gunakan saat pengguna mau menambah atau mengubah fitur VoltCraft (simbol denah, perabot, halaman web, kolom, aksi, tool chat, skill). Contoh "tambah simbol AC cassette", "tambah halaman purchase order".
---

# Mengembangkan VoltCraft

Folder plugin adalah dua tingkat di atas file ini. Kerjakan di salinan repo milik pengguna (hasil `git clone`), bukan di cache plugin.

## Peta

| Mau ubah | File |
|---|---|
| Simbol listrik / smart home | `web/editor/denah.js` → `SYMBOLS` (satu baris per simbol) |
| Perabot | `web/editor/denah.js` → `FURNITURE` (nama, lebar, panjang, tinggi meter) |
| Perilaku denah 2D/3D | `web/editor/denah.js` |
| Halaman web | `web/pages/` (satu file per halaman); daftarkan di `web/app.js` (`PAGES`) dan `web/components/menu.js` |
| Komponen | `web/components/`: `grid` + `column-filter` (tabel), `form`, `popup`, `line-table` (barang quotation), `page`, `menu`, `chart` |
| Aturan bisnis tanpa layar (hitungan, validasi, laporan) | `web/domain/`; tulis tes dulu di `test/web.test.mjs` |
| Koneksi server | `web/core/api.js` |
| Tampilan | `web/styles/` (warna dan font di `tokens.css`) |
| Aturan data, hak akses, hitungan | `supabase/migrations/` (fungsi `rc`) |
| Tool chat | `server/mcp.mjs` → `TOOLS` |
| Alur chat | `skills/<nama>/SKILL.md` |

Simbol atau perabot baru juga harus ditambahkan ke keterangan tool `simpan_denah` di `server/mcp.mjs`.

## Aturan

1. Perubahan database sesudah dipakai: JANGAN edit migrasi lama. Buat file baru `supabase/migrations/000N_nama.sql` (`alter table ...`, `create or replace function ...`). Lalu `npm run sql` untuk memperbarui `supabase/setup.sql`. Mode lokal menjalankan migrasi otomatis; di Supabase jalankan `setup.sql` di SQL Editor.
2. Fitur data baru = aksi di `rc()` + tool di `TOOLS` + halaman bila perlu + skill. Cek peran dengan `rc_need`.
3. Stok dan log tidak boleh diubah atau dihapus; koreksi lewat baris baru.
4. Jalankan `npm test`, lalu cek di browser lewat `npm run web`.
5. Naikkan `version` di `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`, dan `package.json`.
6. Setiap perubahan yang terlihat pengguna ditulis dalam dua bahasa, Indonesia dulu lalu Inggris: `README.md` (Indonesia) dan `README.en.md` (English), riwayat versi di `docs/FITUR.md`, dan teks layar baru di `web/i18n.js`. Jangan lewatkan bahasa Inggrisnya.
7. Jangan commit `config.json`, `data-saya/`, atau kunci apa pun. Commit dan push hanya bila diminta.
