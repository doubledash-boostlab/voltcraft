-- Kode gudang tampil di halaman web, jadi tanda kutip, < > dan sejenisnya ditolak.
-- "not valid": hanya berlaku untuk baris baru atau yang diubah, data lama tidak membuat migrasi gagal.
alter table warehouses add constraint kode_gudang_hanya_huruf_angka
  check (code ~ '^[A-Za-z0-9 _./-]+$') not valid;
