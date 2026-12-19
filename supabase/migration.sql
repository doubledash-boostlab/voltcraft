-- Memindahkan data asli ke VoltCraft. Butuh semua file di supabase/migrations/ sudah dijalankan.
-- Aman dijalankan ulang. Tidak menghapus apa pun.
--
-- Cara pakai:
--   1. Jalankan file ini sekali di SQL Editor. Terbentuk tabel penampung di skema "impor".
--   2. Isi tabel penampung: Table Editor -> pilih skema "impor" -> Insert -> Import data from CSV.
--      Nama kolom CSV harus sama dengan nama kolom tabel. Semua kolom boleh kosong kecuali sku/nama.
--   3. Jalankan:  select impor.jalankan();
--      Bila ada baris salah, tidak ada yang dipindahkan dan semua kesalahan disebutkan.

create schema if not exists impor;
create table if not exists impor.vendor (name text, country text, contact text, email text, phone text, notes text);
create table if not exists impor.customer (name text, address text, contact text, email text, phone text, notes text);
create table if not exists impor.barang (sku text, name text, brand text, grp text, sub_grp text, uom text, vendor text,
  sell_price text, cost text, min_stock text, notes text);
create table if not exists impor.stok_awal (sku text, gudang text, qty text);

-- "150000", "150.000", "Rp 1.500.000,50" dan "2,5" diterima; yang lain jadi kesalahan (bukan ditebak)
create or replace function impor.angka(v text) returns numeric language plpgsql immutable as $$
declare s text := regexp_replace(coalesce(v, ''), '(rp|\s)', '', 'gi');
begin
  if s = '' then return null; end if;
  if s ~ '^\d{1,3}(\.\d{3})+(,\d+)?$' then return replace(replace(s, '.', ''), ',', '.')::numeric; end if;
  if s ~ '^\d+([.,]\d{1,2})?$' then return replace(s, ',', '.')::numeric; end if;
  return -1;
end $$;

create or replace function impor.jalankan() returns jsonb language plpgsql set search_path = public as $$
declare errs text[]; r record; it items; wh bigint; n_vendor int; n_customer int; n_barang int; n_stok int := 0;
begin
  select array_agg(e) into errs from (
    select 'barang: ada baris tanpa sku' e from impor.barang where coalesce(trim(sku), '') = ''
    union all select 'barang ' || upper(trim(sku)) || ': sku ganda' from impor.barang group by upper(trim(sku)) having count(*) > 1
    union all select 'barang ' || b.sku || ': nama kosong' from impor.barang b
      where coalesce(trim(b.name), '') = '' and not exists (select 1 from items i where upper(i.sku) = upper(trim(b.sku)))
    union all select 'barang ' || sku || ': harga atau stok minimum bukan angka' from impor.barang
      where -1 in (coalesce(impor.angka(sell_price), 0), coalesce(impor.angka(cost), 0), coalesce(impor.angka(min_stock), 0))
    union all select 'vendor: ada baris tanpa name' from impor.vendor where coalesce(trim(name), '') = ''
    union all select 'customer: ada baris tanpa name' from impor.customer where coalesce(trim(name), '') = ''
    union all select 'stok_awal ' || coalesce(s.sku, '?') || ': sku tidak ada di barang' from impor.stok_awal s
      where not exists (select 1 from items i where upper(i.sku) = upper(trim(s.sku)))
        and not exists (select 1 from impor.barang b where upper(trim(b.sku)) = upper(trim(s.sku)))
    union all select 'stok_awal ' || coalesce(sku, '?') || ': qty harus angka lebih dari 0' from impor.stok_awal
      where coalesce(impor.angka(qty), -1) <= 0
    union all select 'stok_awal ' || upper(trim(sku)) || ': sku dan gudang tertulis dua kali' from impor.stok_awal
      group by upper(trim(sku)), upper(coalesce(nullif(trim(gudang), ''), 'UTAMA')) having count(*) > 1
  ) x;
  if errs is not null then raise exception E'Impor dibatalkan:\n%', array_to_string(errs, E'\n'); end if;

  -- catat di log atas nama owner
  perform set_config('rc.email', (select email from members where role = 'owner' and active order by email limit 1), true);
  perform set_config('rc.via', 'impor', true);

  insert into vendors (name, country, contact, email, phone, notes)
  select distinct on (trim(name)) trim(name), nullif(country, ''), nullif(contact, ''), nullif(email, ''), nullif(phone, ''), nullif(notes, '') from impor.vendor
  on conflict (name) do update set country = coalesce(excluded.country, vendors.country), contact = coalesce(excluded.contact, vendors.contact),
    email = coalesce(excluded.email, vendors.email), phone = coalesce(excluded.phone, vendors.phone), notes = coalesce(excluded.notes, vendors.notes);
  get diagnostics n_vendor = row_count;
  insert into customers (name, address, contact, email, phone, notes)
  select distinct on (trim(name)) trim(name), nullif(address, ''), nullif(contact, ''), nullif(email, ''), nullif(phone, ''), nullif(notes, '') from impor.customer
  on conflict (name) do update set address = coalesce(excluded.address, customers.address), contact = coalesce(excluded.contact, customers.contact),
    email = coalesce(excluded.email, customers.email), phone = coalesce(excluded.phone, customers.phone), notes = coalesce(excluded.notes, customers.notes);
  get diagnostics n_customer = row_count;

  insert into vendors (name) select distinct trim(vendor) from impor.barang where coalesce(trim(vendor), '') <> '' on conflict (name) do nothing;
  n_barang := 0;
  for r in select b.*, v.id as vid from impor.barang b left join vendors v on v.name = trim(b.vendor) loop
    select * into it from items where upper(sku) = upper(trim(r.sku));
    if it.id is null then
      insert into items (sku, name, brand, grp, sub_grp, uom, vendor_id, sell_price, cost, min_stock, notes)
      values (trim(r.sku), trim(r.name), nullif(r.brand, ''), nullif(r.grp, ''), nullif(r.sub_grp, ''), coalesce(nullif(r.uom, ''), 'pcs'), r.vid,
        impor.angka(r.sell_price), impor.angka(r.cost), coalesce(impor.angka(r.min_stock), 0), nullif(r.notes, ''));
    else
      -- kolom kosong tidak menimpa data yang sudah ada
      update items set name = coalesce(nullif(trim(r.name), ''), name), brand = coalesce(nullif(r.brand, ''), brand), grp = coalesce(nullif(r.grp, ''), grp),
        sub_grp = coalesce(nullif(r.sub_grp, ''), sub_grp), uom = coalesce(nullif(r.uom, ''), uom), vendor_id = coalesce(r.vid, vendor_id),
        sell_price = coalesce(impor.angka(r.sell_price), sell_price), cost = coalesce(impor.angka(r.cost), cost),
        min_stock = coalesce(impor.angka(r.min_stock), min_stock), notes = coalesce(nullif(r.notes, ''), notes) where id = it.id;
    end if;
    n_barang := n_barang + 1;
  end loop;

  for r in select trim(sku) sku, upper(coalesce(nullif(trim(gudang), ''), 'UTAMA')) gudang, impor.angka(qty) qty from impor.stok_awal loop
    insert into warehouses (code, name) values (r.gudang, 'Gudang ' || initcap(r.gudang)) on conflict (code) do nothing;
    wh := rc_wh(r.gudang);
    it := rc_item(r.sku);
    -- hanya untuk barang yang belum punya transaksi di gudang itu, supaya impor ulang tidak menggandakan stok
    if not exists (select 1 from movements where item_id = it.id and (from_wh = wh or to_wh = wh)) then
      perform rc_move('masuk', it.id, null, wh, r.qty, 'IMPOR', 'stok awal dari migrasi');
      n_stok := n_stok + 1;
    end if;
  end loop;

  return jsonb_build_object('vendor', n_vendor, 'customer', n_customer, 'barang', n_barang, 'stok_awal', n_stok);
end $$;

revoke all on schema impor from public;
revoke execute on all functions in schema impor from public;
