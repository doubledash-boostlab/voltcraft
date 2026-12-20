---
name: halaman
description: Buat halaman HTML sendiri (artifact di library Claude) yang menampilkan data VoltCraft langsung dari Supabase, bisa dibuka di HP atau tablet dan di-refresh. Pakai untuk "buatkan halaman stok", "dashboard sendiri", "tampilan quotation untuk HP".
---
# Halaman buatan sendiri

Contoh yang sudah jadi: `hp/halaman-contoh.html` di folder plugin (dua tingkat di atas file ini). Salin polanya, ubah tampilan dan data sesuai permintaan.

## Aturan
1. **Baca saja.** SQL selalu `begin read only;` lalu `set_config('rc.email', ...)` lalu `select rc('<aksi>', ...)`. Tidak ada `select` langsung ke tabel. Pencatatan tetap lewat chat.
2. Aksi baca: `items.list`, `quote.list`, `quote.get`, `log.movements`, `log.audit`, `po.list`, `opname.list`, `task.list`, `dashboard`, `design.list`, `master.list`.
3. Data dari database ditulis dengan `textContent`, bukan `innerHTML`.
4. Jangan tampilkan modal, fee, dan profit kecuali diminta pemiliknya.
5. Rancang untuk HP: satu kolom, tombol minimal 44 px, ada "Muat ulang", pesan jelas saat konektor belum tersambung.
6. Nilai project dan email hanya ada di halaman yang dipublikasikan, tidak di repo.

## Publikasikan
Terbitkan sebagai artifact privat, lalu deklarasikan konektor: server `Supabase`, tool `execute_sql`. Katakan kepada pengguna: halaman memakai konektor milik pembukanya, yang berakses penuh ke database, jadi jangan dibagikan. Butuh tim: pakai web VoltCraft.
