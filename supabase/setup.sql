-- Wirely: install baru DAN update. Tempel seluruh file ini di Supabase SQL Editor, lalu Run.
-- Aman dijalankan berulang: hanya bagian yang belum terpasang yang dijalankan, data tidak dihapus.
-- Gagal di tengah = tidak ada yang berubah.
-- File ini dibuat otomatis (WRITE_SQL=1 cargo test setup_sql). Jangan diedit; ubah lewat supabase/migrations/.

create table if not exists rc_migrations (name text primary key);
alter table rc_migrations enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on rc_migrations from anon, authenticated;
  end if;
end $$;

do $setup$ begin
  if not exists (select 1 from rc_migrations where name = '0001_voltcraft.sql') then
    if to_regclass('public.items') is not null then
      insert into rc_migrations values ('0001_voltcraft.sql');
    else
    execute $rcmig$
-- Wirely v0.1. Jalankan di Supabase (SQL Editor) atau otomatis di database lokal.
-- Semua akses lewat satu fungsi rc(action, p). Tabel tertutup untuk klien (RLS tanpa policy).

create table members (
  email text primary key, name text,
  role text not null check (role in ('owner','admin','gudang','sales','designer','viewer')),
  active boolean not null default true);
create table warehouses (id bigserial primary key, code text unique not null, name text not null);
create table vendors (
  id bigserial primary key, name text unique not null, country text, contact text,
  email text, phone text, notes text);
create table customers (
  id bigserial primary key, name text unique not null, address text, contact text,
  email text, phone text, notes text);
create table items (
  id bigserial primary key, sku text unique not null, name text not null, brand text,
  grp text, sub_grp text, uom text not null default 'pcs', vendor_id bigint references vendors,
  sell_price numeric(16,2) check (sell_price >= 0), cost numeric(16,2) check (cost >= 0),
  min_stock numeric(14,2) not null default 0, notes text);
create table item_relations (
  item_id bigint not null references items on delete cascade,
  related_id bigint not null references items on delete cascade,
  kind text not null check (kind in ('butuh','cocok','pengganti')),
  qty numeric(14,2) not null default 1 check (qty > 0),
  primary key (item_id, related_id, kind));
create table designs (
  id bigserial primary key, name text not null, customer_id bigint references customers,
  rev int not null default 1, data jsonb not null default '{"rooms":[],"items":[]}',
  updated_by text, updated_at timestamptz not null default now());
create table quotations (
  id bigserial primary key, number text unique not null, rev int not null default 1,
  customer_id bigint not null references customers, project text, designer text,
  warehouse_id bigint not null references warehouses, design_id bigint references designs,
  status text not null default 'draft'
    check (status in ('draft','disetujui','terkirim','deal','selesai','batal')),
  discount_pct numeric(5,2) not null default 0 check (discount_pct between 0 and 100),
  tax_pct numeric(5,2) not null default 0 check (tax_pct between 0 and 100),
  notes text, valid_until date, created_by text, created_at timestamptz not null default now());
create table quotation_lines (
  id bigserial primary key, quotation_id bigint not null references quotations on delete cascade,
  item_id bigint not null references items, room text,
  qty numeric(14,2) not null check (qty > 0), price numeric(16,2) not null default 0, cost numeric(16,2));
create table payments (
  id bigserial primary key, quotation_id bigint not null references quotations,
  paid_on date not null default current_date, amount numeric(16,2) not null check (amount <> 0),
  ref text, actor text, note text, reverses bigint unique references payments);
-- Buku stok: tidak pernah diubah/dihapus. Saldo = masuk ke gudang - keluar dari gudang.
create table movements (
  id bigserial primary key, ts timestamptz not null default now(),
  type text not null check (type in ('masuk','keluar','mutasi','koreksi','batal')),
  item_id bigint not null references items,
  from_wh bigint references warehouses, to_wh bigint references warehouses,
  qty numeric(14,2) not null check (qty > 0), ref text, note text,
  actor text not null, via text, reverses bigint unique references movements,
  check (from_wh is not null or to_wh is not null), check (from_wh is distinct from to_wh));
create index on movements (item_id);
create table settings (
  id int primary key default 1 check (id = 1), company text, address text, phone text,
  terms text, tax_pct numeric(5,2) not null default 0);
insert into settings (id, company, terms)
  values (1, 'Nama Perusahaan', 'DP 50%, pelunasan sebelum pemasangan. Berlaku 14 hari.');
insert into warehouses (code, name) values ('UTAMA', 'Gudang Utama');
create table audit_log (
  id bigserial primary key, ts timestamptz not null default now(), actor text, via text,
  tbl text not null, action text not null, row_key text, before jsonb, after jsonb);

create function rc_email() returns text language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email',
    nullif(current_setting('rc.email', true), '')) $$;

create function rc_audit() returns trigger language plpgsql security definer set search_path = public as $$
declare b jsonb; a jsonb; r jsonb;
begin
  if tg_op <> 'INSERT' then b := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then a := to_jsonb(new); end if;
  if b is not distinct from a then return null; end if;
  r := coalesce(a, b);
  insert into audit_log (actor, via, tbl, action, row_key, before, after) values (
    rc_email(), current_setting('rc.via', true), tg_table_name, lower(tg_op),
    coalesce(r->>'number', r->>'sku', r->>'email', r->>'code', r->>'name', r->>'id', r->>'item_id'), b, a);
  return null;
end $$;

create function rc_immutable() returns trigger language plpgsql as $$
begin raise exception 'Log tidak boleh diubah atau dihapus. Gunakan transaksi pembatalan.'; end $$;

do $$ declare t text; begin
  foreach t in array array['members','warehouses','vendors','customers','items','item_relations',
    'designs','quotations','quotation_lines','payments','settings'] loop
    execute format('create trigger audit after insert or update or delete on %I for each row execute function rc_audit()', t);
  end loop;
  foreach t in array array['movements','audit_log','payments'] loop
    execute format('create trigger keep before update or delete on %I for each row execute function rc_immutable()', t);
  end loop;
end $$;

create function rc_need(role text, allowed text) returns void language plpgsql as $$
begin
  if role <> all (string_to_array('owner,admin,' || allowed, ',')) then
    raise exception 'Akses ditolak: role % tidak boleh melakukan ini.', role;
  end if;
end $$;

create function rc_on_hand(p_item bigint, p_wh bigint) returns numeric language sql stable as $$
  select coalesce(sum(case when p_wh is null then
      (to_wh is not null)::int - (from_wh is not null)::int
    else (to_wh is not distinct from p_wh)::int - (from_wh is not distinct from p_wh)::int end * qty), 0)
  from movements where item_id = p_item $$;

create function rc_reserved(p_item bigint, p_wh bigint) returns numeric language sql stable as $$
  select coalesce(sum(l.qty), 0) from quotation_lines l join quotations q on q.id = l.quotation_id
  where q.status = 'deal' and l.item_id = p_item and (p_wh is null or q.warehouse_id = p_wh) $$;

create function rc_wh(code text) returns bigint language plpgsql stable as $$
declare v bigint;
begin
  select id into v from warehouses w where upper(w.code) = upper($1) or lower(w.name) = lower($1);
  if v is null then raise exception 'Gudang "%" tidak ditemukan.', code; end if;
  return v;
end $$;

create function rc_item(code text) returns items language plpgsql stable as $$
declare v items;
begin
  select * into v from items where upper(sku) = upper(code);
  if v.id is null then raise exception 'SKU "%" tidak ditemukan.', code; end if;
  return v;
end $$;

create function rc_move(p_type text, p_item bigint, p_from bigint, p_to bigint, p_qty numeric,
  p_ref text, p_note text, p_reverses bigint default null) returns bigint language plpgsql as $$
declare v bigint; have numeric;
begin
  if p_qty is null or p_qty <= 0 then raise exception 'Jumlah harus lebih dari 0.'; end if;
  perform pg_advisory_xact_lock(p_item);
  if p_from is not null then
    have := rc_on_hand(p_item, p_from);
    if have < p_qty then raise exception 'Stok tidak cukup: ada %, diminta %.', have, p_qty; end if;
  end if;
  insert into movements (type, item_id, from_wh, to_wh, qty, ref, note, actor, via, reverses)
  values (p_type, p_item, p_from, p_to, p_qty, p_ref, p_note, rc_email(),
    current_setting('rc.via', true), p_reverses) returning id into v;
  return v;
end $$;

-- Cek kebutuhan: stok, aksesoris wajib, dan total. Dipakai chat, web, dan denah.
create function rc_check(p jsonb, show_cost boolean) returns jsonb language plpgsql as $$
declare
  wh bigint := case when coalesce(p->>'wh','') <> '' then rc_wh(p->>'wh') end;
  ln jsonb; it items; rel record; rows jsonb := '[]'; warn jsonb := '[]';
  want jsonb := '{}'; k text; avail numeric; q numeric;
  sub numeric := 0; hpp numeric := 0; no_price boolean := false; no_cost boolean := false;
  disc numeric := coalesce((p->>'discount_pct')::numeric, 0);
  tax numeric := coalesce((p->>'tax_pct')::numeric, (select tax_pct from settings));
begin
  for ln in select * from jsonb_array_elements(coalesce(p->'lines', '[]')) loop
    it := rc_item(ln->>'sku'); q := (ln->>'qty')::numeric;
    if q is null or q <= 0 then raise exception 'Jumlah untuk % harus lebih dari 0.', it.sku; end if;
    want := jsonb_set(want, array[it.sku], to_jsonb(coalesce((want->>it.sku)::numeric, 0) + q));
    rows := rows || jsonb_build_object('sku', it.sku, 'name', it.name, 'room', ln->>'room', 'qty', q,
      'uom', it.uom, 'price', coalesce((ln->>'price')::numeric, it.sell_price),
      'total', q * coalesce((ln->>'price')::numeric, it.sell_price, 0));
    sub := sub + q * coalesce((ln->>'price')::numeric, it.sell_price, 0);
    hpp := hpp + q * coalesce(it.cost, 0);
    no_price := no_price or coalesce((ln->>'price')::numeric, it.sell_price) is null;
    no_cost := no_cost or it.cost is null;
  end loop;
  for k in select jsonb_object_keys(want) loop
    it := rc_item(k); q := (want->>k)::numeric;
    avail := rc_on_hand(it.id, wh) - rc_reserved(it.id, wh);
    if q > avail then warn := warn || to_jsonb(format('%s: stok kurang %s (butuh %s, tersedia %s)', k, trim_scale(q - avail), trim_scale(q), trim_scale(avail))); end if;
    for rel in select r.qty, i.sku, i.name from item_relations r join items i on i.id = r.related_id
      where r.item_id = it.id and r.kind = 'butuh' loop
      if coalesce((want->>rel.sku)::numeric, 0) < q * rel.qty then
        warn := warn || to_jsonb(format('%s butuh %s x %s (%s), di daftar baru %s',
          k, trim_scale(q * rel.qty), rel.sku, rel.name, trim_scale(coalesce((want->>rel.sku)::numeric, 0))));
      end if;
    end loop;
  end loop;
  if no_price then warn := warn || to_jsonb('Ada barang tanpa harga jual, total belum lengkap.'::text); end if;
  return jsonb_build_object('lines', rows, 'warnings', warn, 'subtotal', sub,
    'discount_pct', disc, 'discount', round(sub * disc / 100, 2),
    'tax_pct', tax, 'tax', round(sub * (1 - disc / 100) * tax / 100, 2),
    'total', round(sub * (1 - disc / 100), 2) + round(sub * (1 - disc / 100) * tax / 100, 2))
    || case when show_cost and not no_cost then
      jsonb_build_object('hpp', hpp, 'gross_profit', round(sub * (1 - disc / 100), 2) - hpp) else '{}' end;
end $$;

create function rc_quote(qid bigint, show_cost boolean) returns jsonb language sql stable as $$
  select jsonb_build_object('number', q.number, 'rev', q.rev, 'status', q.status,
    'customer', c.name, 'address', c.address, 'project', q.project, 'designer', q.designer,
    'warehouse', w.code, 'date', q.created_at::date, 'valid_until', q.valid_until, 'notes', q.notes,
    'design_id', q.design_id, 'discount_pct', q.discount_pct, 'tax_pct', q.tax_pct,
    'lines', (select coalesce(jsonb_agg(jsonb_build_object('sku', i.sku, 'name', i.name, 'room', l.room,
        'qty', l.qty, 'uom', i.uom, 'price', l.price, 'total', l.qty * l.price) order by l.id), '[]')
      from quotation_lines l join items i on i.id = l.item_id where l.quotation_id = q.id),
    'subtotal', t.sub,
    'discount', round(t.sub * q.discount_pct / 100, 2),
    'tax', round(t.sub * (1 - q.discount_pct / 100) * q.tax_pct / 100, 2),
    'total', round(t.sub * (1 - q.discount_pct / 100), 2) + round(t.sub * (1 - q.discount_pct / 100) * q.tax_pct / 100, 2),
    'paid', (select coalesce(sum(amount), 0) from payments where quotation_id = q.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'date', p.paid_on, 'amount', p.amount,
        'ref', p.ref, 'actor', p.actor, 'note', p.note, 'reverses', p.reverses,
        'reversed', exists (select 1 from payments x where x.reverses = p.id)) order by p.id), '[]')
      from payments p where p.quotation_id = q.id),
    'company', (select to_jsonb(s) - 'id' from settings s))
    || case when show_cost and t.complete then jsonb_build_object('hpp', t.hpp,
      'gross_profit', round(t.sub * (1 - q.discount_pct / 100), 2) - t.hpp) else '{}' end
  from quotations q join customers c on c.id = q.customer_id join warehouses w on w.id = q.warehouse_id,
  lateral (select coalesce(sum(qty * price), 0) sub, coalesce(sum(qty * cost), 0) hpp,
    bool_and(cost is not null) complete from quotation_lines where quotation_id = q.id) t
  where q.id = qid $$;

create function rc(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me members; see_cost boolean; d jsonb := coalesce(p->'data', p);
  it items; rel items; m movements; q quotations; ds designs; pay payments; old jsonb := '[]';
  wh bigint; a bigint; b bigint; cid bigint; vid bigint; n bigint; amt numeric;
  r jsonb; ln jsonb; chk jsonb; errs jsonb := '[]'; i int := 0; added int := 0; changed int := 0; new_status text; st text;
begin
  perform set_config('rc.via', coalesce(p->>'_via', 'web'), true);
  select * into me from members where lower(email) = lower(rc_email()) and active;
  if me.email is null then raise exception 'Akun % belum terdaftar di Team.', coalesce(rc_email(), '(belum login)'); end if;
  see_cost := me.role in ('owner','admin');

  case action
  when 'me' then
    return jsonb_build_object('email', me.email, 'name', me.name, 'role', me.role);

  when 'items.list' then
    wh := case when coalesce(p->>'wh','') <> '' then rc_wh(p->>'wh') end;
    return (select coalesce(jsonb_agg(x.row order by x.sku), '[]') from (
      select s.sku, jsonb_build_object('sku', s.sku, 'name', s.name, 'brand', s.brand, 'grp', s.grp,
        'sub_grp', s.sub_grp, 'vendor', v.name, 'uom', s.uom, 'on_hand', s.on_hand, 'reserved', s.reserved,
        'available', s.on_hand - s.reserved, 'min_stock', s.min_stock,
        'status', case when s.on_hand - s.reserved <= 0 then 'habis'
                       when s.on_hand - s.reserved < s.min_stock then 'menipis' else 'aman' end,
        'sell_price', s.sell_price,
        'per_gudang', (select coalesce(jsonb_object_agg(w.code, rc_on_hand(s.id, w.id)), '{}') from warehouses w),
        'butuh', (select coalesce(jsonb_agg(ri.sku), '[]') from item_relations ir
                  join items ri on ri.id = ir.related_id where ir.item_id = s.id and ir.kind = 'butuh'))
        || case when see_cost then jsonb_build_object('cost', s.cost) else '{}' end as row
      from (select *, rc_on_hand(id, wh) on_hand, rc_reserved(id, wh) reserved from items) s
      left join vendors v on v.id = s.vendor_id
      where (coalesce(p->>'q','') = '' or concat_ws(' ', s.sku, s.name, s.brand, s.grp, s.sub_grp) ilike '%' || (p->>'q') || '%')
        and (coalesce(p->>'grp','') = '' or s.grp ilike p->>'grp')) x
      where not coalesce((p->>'low')::boolean, false) or x.row->>'status' <> 'aman');

  when 'stock.post' then
    perform rc_need(me.role, 'gudang');
    it := rc_item(p->>'sku'); st := p->>'type'; amt := (p->>'qty')::numeric;
    a := case when coalesce(p->>'from','') <> '' then rc_wh(p->>'from') end;
    b := case when coalesce(p->>'to','') <> '' then rc_wh(p->>'to') end;
    if st = 'masuk' and (b is null or a is not null) then raise exception 'Masuk: isi gudang tujuan (to) saja.';
    elsif st = 'keluar' and (a is null or b is not null) then raise exception 'Keluar: isi gudang asal (from) saja.';
    elsif st = 'mutasi' and (a is null or b is null) then raise exception 'Mutasi: isi gudang asal dan tujuan.';
    elsif st = 'koreksi' and ((a is null) = (b is null) or coalesce(p->>'note','') = '') then
      raise exception 'Koreksi: isi satu gudang (to = tambah, from = kurang) dan alasan (note).';
    elsif st is null or st not in ('masuk','keluar','mutasi','koreksi') then raise exception 'Jenis transaksi tidak dikenal: %', st;
    end if;
    n := rc_move(st, it.id, a, b, amt, p->>'ref', p->>'note');
    return jsonb_build_object('id', n, 'sku', it.sku, 'on_hand_total', rc_on_hand(it.id, null));

  when 'stock.reverse' then
    perform rc_need(me.role, 'gudang');
    select * into m from movements where id = (p->>'id')::bigint;
    if m.id is null or m.type = 'batal' then raise exception 'Transaksi tidak bisa dibatalkan.'; end if;
    if exists (select 1 from movements where reverses = m.id) then raise exception 'Transaksi % sudah dibatalkan.', m.id; end if;
    if coalesce(p->>'note','') = '' then raise exception 'Isi alasan pembatalan (note).'; end if;
    n := rc_move('batal', m.item_id, m.to_wh, m.from_wh, m.qty, m.ref, p->>'note', m.id);
    return jsonb_build_object('id', n, 'membatalkan', m.id);

  when 'log.movements' then
    return (select coalesce(jsonb_agg(x), '[]') from (
      select mv.id, mv.ts, mv.type, s.sku, s.name, f.code as "from", t.code as "to", mv.qty, mv.ref, mv.note,
        mv.actor, mv.via, mv.reverses
      from movements mv join items s on s.id = mv.item_id
      left join warehouses f on f.id = mv.from_wh left join warehouses t on t.id = mv.to_wh
      where (coalesce(p->>'sku','') = '' or s.sku ilike p->>'sku')
        and (coalesce(p->>'type','') = '' or mv.type = p->>'type')
        and (coalesce(p->>'wh','') = '' or rc_wh(p->>'wh') in (mv.from_wh, mv.to_wh))
        and (coalesce(p->>'since','') = '' or mv.ts >= (p->>'since')::date)
        and (coalesce(p->>'until','') = '' or mv.ts < (p->>'until')::date + 1)
      order by mv.id desc limit least(coalesce((p->>'limit')::int, 500), 5000)) x);

  when 'log.audit' then
    perform rc_need(me.role, 'owner');
    return (select coalesce(jsonb_agg(x), '[]') from (
      select id, ts, actor, via, tbl, al.action, row_key, before, after from audit_log al
      where (coalesce(p->>'tbl','') = '' or tbl = p->>'tbl')
        and (coalesce(p->>'actor','') = '' or actor ilike p->>'actor')
      order by id desc limit least(coalesce((p->>'limit')::int, 300), 2000)) x);

  when 'master.list' then
    case p->>'entity'
      when 'vendors' then return (select coalesce(jsonb_agg(to_jsonb(v) - 'id' order by v.name), '[]') from vendors v);
      when 'customers' then return (select coalesce(jsonb_agg(to_jsonb(c) - 'id' order by c.name), '[]') from customers c);
      when 'warehouses' then return (select coalesce(jsonb_agg(to_jsonb(w) - 'id' order by w.code), '[]') from warehouses w);
      when 'members' then return (select coalesce(jsonb_agg(to_jsonb(x) order by x.email), '[]') from members x);
      else raise exception 'entity harus vendors, customers, warehouses, atau members.';
    end case;

  when 'master.save' then
    case p->>'entity'
      when 'vendors' then
        perform rc_need(me.role, 'gudang');
        insert into vendors (name, country, contact, email, phone, notes)
          values (d->>'name', d->>'country', d->>'contact', d->>'email', d->>'phone', d->>'notes')
          on conflict (name) do update set country = coalesce(excluded.country, vendors.country),
            contact = coalesce(excluded.contact, vendors.contact), email = coalesce(excluded.email, vendors.email),
            phone = coalesce(excluded.phone, vendors.phone), notes = coalesce(excluded.notes, vendors.notes);
      when 'customers' then
        perform rc_need(me.role, 'sales');
        insert into customers (name, address, contact, email, phone, notes)
          values (d->>'name', d->>'address', d->>'contact', d->>'email', d->>'phone', d->>'notes')
          on conflict (name) do update set address = coalesce(excluded.address, customers.address),
            contact = coalesce(excluded.contact, customers.contact), email = coalesce(excluded.email, customers.email),
            phone = coalesce(excluded.phone, customers.phone), notes = coalesce(excluded.notes, customers.notes);
      when 'warehouses' then
        perform rc_need(me.role, 'owner');
        insert into warehouses (code, name) values (upper(d->>'code'), d->>'name')
          on conflict (code) do update set name = excluded.name;
      when 'members' then
        perform rc_need(me.role, 'owner');
        if (d->>'role' = 'owner' or exists (select 1 from members where lower(email) = lower(d->>'email') and role = 'owner'))
          and me.role <> 'owner' then raise exception 'Hanya owner yang boleh mengubah owner.'; end if;
        insert into members (email, name, role, active)
          values (lower(d->>'email'), d->>'name', d->>'role', coalesce((d->>'active')::boolean, true))
          on conflict (email) do update set name = coalesce(excluded.name, members.name),
            role = excluded.role, active = excluded.active;
        if not exists (select 1 from members where role = 'owner' and active) then
          raise exception 'Harus ada minimal satu owner aktif.'; end if;
      when 'items' then
        perform rc_need(me.role, 'gudang');
        if coalesce(d->>'sku','') = '' then raise exception 'SKU wajib diisi.'; end if;
        if coalesce(d->>'vendor','') <> '' then
          insert into vendors (name) values (d->>'vendor') on conflict (name) do nothing;
          select id into vid from vendors where name = d->>'vendor';
        end if;
        if not see_cost then d := d - 'cost'; end if;
        select * into it from items where upper(sku) = upper(d->>'sku');
        if it.id is null then
          insert into items (sku, name, brand, grp, sub_grp, uom, vendor_id, sell_price, cost, min_stock, notes)
          values (d->>'sku', d->>'name', d->>'brand', d->>'grp', d->>'sub_grp', coalesce(nullif(d->>'uom',''), 'pcs'), vid,
            nullif(d->>'sell_price','')::numeric, nullif(d->>'cost','')::numeric,
            coalesce(nullif(d->>'min_stock','')::numeric, 0), d->>'notes');
        else
          update items set name = coalesce(nullif(d->>'name',''), name), brand = coalesce(d->>'brand', brand),
            grp = coalesce(d->>'grp', grp), sub_grp = coalesce(d->>'sub_grp', sub_grp),
            uom = coalesce(nullif(d->>'uom',''), uom), vendor_id = coalesce(vid, vendor_id),
            sell_price = coalesce(nullif(d->>'sell_price','')::numeric, sell_price),
            cost = coalesce(nullif(d->>'cost','')::numeric, cost),
            min_stock = coalesce(nullif(d->>'min_stock','')::numeric, min_stock),
            notes = coalesce(d->>'notes', notes) where id = it.id;
        end if;
      else raise exception 'entity tidak dikenal.';
    end case;
    return '{"ok":true}';

  when 'relations.save' then
    perform rc_need(me.role, 'gudang');
    it := rc_item(p->>'sku'); rel := rc_item(p->>'related_sku');
    if coalesce((p->>'remove')::boolean, false) then
      delete from item_relations where item_id = it.id and related_id = rel.id and kind = p->>'kind';
    else
      insert into item_relations values (it.id, rel.id, p->>'kind', coalesce((p->>'qty')::numeric, 1))
        on conflict (item_id, related_id, kind) do update set qty = excluded.qty;
    end if;
    return '{"ok":true}';

  when 'import.items' then
    -- commit=false: hanya preview. commit=true: semua baris masuk atau tidak sama sekali.
    perform rc_need(me.role, 'gudang');
    for r in select * from jsonb_array_elements(p->'rows') loop
      i := i + 1;
      if coalesce(r->>'sku','') = '' then errs := errs || to_jsonb(format('baris %s: SKU kosong', i)); continue; end if;
      select * into it from items where upper(sku) = upper(r->>'sku');
      if it.id is null and coalesce(r->>'name','') = '' then errs := errs || to_jsonb(format('baris %s: nama kosong', i)); continue; end if;
      if coalesce(r->>'stock','') <> '' and r->>'stock' !~ '^\d+(\.\d+)?$' then
        errs := errs || to_jsonb(format('baris %s: stok bukan angka', i)); continue; end if;
      if it.id is null then added := added + 1; else changed := changed + 1; end if;
      if coalesce((p->>'commit')::boolean, false) then
        perform rc('master.save', jsonb_build_object('entity', 'items', 'data', r, '_via', p->>'_via'));
        -- stok awal hanya untuk SKU yang belum punya transaksi, supaya import ulang tidak dobel
        it := rc_item(r->>'sku');
        if coalesce(nullif(r->>'stock','')::numeric, 0) > 0
          and not exists (select 1 from movements where item_id = it.id) then
          perform rc_move('masuk', it.id, null, rc_wh(coalesce(nullif(r->>'wh',''), 'UTAMA')),
            (r->>'stock')::numeric, 'IMPORT', 'stok awal dari import');
        end if;
      end if;
    end loop;
    if coalesce((p->>'commit')::boolean, false) then
      if jsonb_array_length(errs) > 0 then raise exception 'Import dibatalkan: %', errs; end if;
      for r in select * from jsonb_array_elements(coalesce(p->'relations', '[]')) loop
        perform rc('relations.save', r || jsonb_build_object('_via', p->>'_via'));
      end loop;
    end if;
    return jsonb_build_object('baru', added, 'diubah', changed, 'error', errs,
      'committed', coalesce((p->>'commit')::boolean, false));

  when 'quote.check' then
    return rc_check(p, see_cost);

  when 'quote.save' then
    perform rc_need(me.role, 'sales');
    if jsonb_array_length(coalesce(p->'lines', '[]')) = 0 then raise exception 'Quotation butuh minimal satu barang.'; end if;
    chk := rc_check(p, true);
    wh := rc_wh(coalesce(nullif(p->>'wh',''), 'UTAMA'));
    if coalesce(p->>'number','') <> '' then
      select * into q from quotations where number = p->>'number' for update;
      if q.id is null then raise exception 'Quotation % tidak ada.', p->>'number'; end if;
      if q.status not in ('draft','disetujui','terkirim') then raise exception 'Quotation berstatus % tidak bisa direvisi.', q.status; end if;
      update quotations set rev = rev + 1, status = 'draft', project = coalesce(p->>'project', project),
        designer = coalesce(p->>'designer', designer), warehouse_id = wh, notes = coalesce(p->>'notes', notes),
        discount_pct = coalesce((p->>'discount_pct')::numeric, discount_pct),
        tax_pct = coalesce((p->>'tax_pct')::numeric, tax_pct) where id = q.id;
      select coalesce(jsonb_agg(jsonb_build_object('item', item_id, 'room', coalesce(room, ''), 'price', price) order by id), '[]')
        into old from quotation_lines where quotation_id = q.id and price > 0;
      delete from quotation_lines where quotation_id = q.id;
    else
      if coalesce(p->>'customer','') = '' then raise exception 'Customer wajib diisi.'; end if;
      insert into customers (name) values (p->>'customer') on conflict (name) do nothing;
      select id into cid from customers where name = p->>'customer';
      perform pg_advisory_xact_lock(1001);
      st := 'Q' || to_char(now(), 'YYMM') || '-';
      select coalesce(max(substr(number, length(st) + 1)::int), 0) + 1 into n from quotations where number like st || '%';
      insert into quotations (number, customer_id, project, designer, warehouse_id, design_id, discount_pct, tax_pct, notes, valid_until, created_by)
      values (st || lpad(n::text, 3, '0'), cid, p->>'project', p->>'designer', wh, (p->>'design_id')::bigint,
        coalesce((p->>'discount_pct')::numeric, 0), coalesce((p->>'tax_pct')::numeric, (select tax_pct from settings)),
        p->>'notes', current_date + 14, me.email) returning * into q;
    end if;
    for ln in select * from jsonb_array_elements(p->'lines') loop
      it := rc_item(ln->>'sku');
      insert into quotation_lines (quotation_id, item_id, room, qty, price, cost)
      values (q.id, it.id, ln->>'room', (ln->>'qty')::numeric, coalesce((ln->>'price')::numeric,
        -- harga lama: ruang yang sama dulu, lalu barang yang sama
        (select (o.v->>'price')::numeric from jsonb_array_elements(old) with ordinality o(v, n)
          where (o.v->>'item')::bigint = it.id order by (o.v->>'room' = coalesce(ln->>'room', '')) desc, o.n limit 1),
        it.sell_price, 0), it.cost);
    end loop;
    return rc_quote(q.id, see_cost) || jsonb_build_object('warnings', chk->'warnings');

  when 'quote.list' then
    return (select coalesce(jsonb_agg(rc_quote(id, see_cost) - 'lines' - 'company' - 'payments' order by id desc), '[]') from quotations
      where coalesce(p->>'status','') = '' or status = p->>'status');

  when 'quote.get' then
    select * into q from quotations where number = p->>'number';
    if q.id is null then raise exception 'Quotation % tidak ada.', p->>'number'; end if;
    return rc_quote(q.id, see_cost);

  when 'quote.status' then
    select * into q from quotations where number = p->>'number' for update;
    if q.id is null then raise exception 'Quotation % tidak ada.', p->>'number'; end if;
    new_status := p->>'status';
    if not ((q.status, new_status) in (('draft','disetujui'), ('disetujui','terkirim'), ('terkirim','deal'), ('deal','selesai'))
      or (new_status = 'batal' and q.status not in ('selesai','batal'))) then
      raise exception 'Status % tidak bisa menjadi %. Urutan: draft > disetujui > terkirim > deal > selesai.', q.status, new_status;
    end if;
    perform rc_need(me.role, case new_status when 'disetujui' then 'owner' when 'selesai' then 'gudang' else 'sales' end);
    if new_status = 'deal' then
      for r in select to_jsonb(x) from (select l.item_id, i.sku, sum(l.qty) qty from quotation_lines l
        join items i on i.id = l.item_id where l.quotation_id = q.id group by 1, 2) x loop
        perform pg_advisory_xact_lock((r->>'item_id')::bigint);
        amt := rc_on_hand((r->>'item_id')::bigint, q.warehouse_id) - rc_reserved((r->>'item_id')::bigint, q.warehouse_id);
        if amt < (r->>'qty')::numeric then
          errs := errs || to_jsonb(format('%s kurang %s', r->>'sku', (r->>'qty')::numeric - amt));
        end if;
      end loop;
    end if;
    if new_status = 'selesai' then
      update quotations set status = new_status where id = q.id;
      for r in select to_jsonb(x) from (select item_id, sum(qty) qty from quotation_lines where quotation_id = q.id group by 1) x loop
        perform rc_move('keluar', (r->>'item_id')::bigint, q.warehouse_id, null, (r->>'qty')::numeric, q.number, 'barang keluar untuk quotation');
      end loop;
    else
      update quotations set status = new_status where id = q.id;
    end if;
    return jsonb_build_object('number', q.number, 'status', new_status, 'stok_kurang', errs);

  when 'payment.add' then
    perform rc_need(me.role, 'sales');
    select * into q from quotations where number = p->>'number';
    if q.id is null or q.status not in ('deal','selesai') then raise exception 'Pembayaran hanya untuk quotation DEAL atau selesai.'; end if;
    if coalesce((p->>'amount')::numeric, 0) <= 0 then raise exception 'Jumlah pembayaran harus lebih dari 0.'; end if;
    insert into payments (quotation_id, paid_on, amount, ref, actor)
      values (q.id, coalesce((p->>'date')::date, current_date), (p->>'amount')::numeric, p->>'ref', me.email);
    return rc_quote(q.id, see_cost) - 'lines' - 'company';

  when 'payment.reverse' then
    perform rc_need(me.role, 'owner');
    if coalesce(p->>'note','') = '' then raise exception 'Isi alasan pembatalan (note).'; end if;
    select * into pay from payments where id = (p->>'id')::bigint for update;
    if pay.id is null or pay.reverses is not null then raise exception 'Pembayaran tidak bisa dibatalkan.'; end if;
    if exists (select 1 from payments where reverses = pay.id) then raise exception 'Pembayaran % sudah dibatalkan.', pay.id; end if;
    insert into payments (quotation_id, amount, ref, actor, note, reverses)
      values (pay.quotation_id, -pay.amount, pay.ref, me.email, p->>'note', pay.id);
    return rc_quote(pay.quotation_id, see_cost) - 'lines' - 'company';

  when 'design.list' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'customer', c.name, 'rev', x.rev,
      'updated_by', x.updated_by, 'updated_at', x.updated_at) order by x.id desc), '[]')
      from designs x left join customers c on c.id = x.customer_id);

  when 'design.get' then
    select * into ds from designs where id = (p->>'id')::bigint;
    if ds.id is null then raise exception 'Denah tidak ada.'; end if;
    return to_jsonb(ds) || jsonb_build_object('customer', (select name from customers where id = ds.customer_id));

  when 'design.save' then
    perform rc_need(me.role, 'sales,designer');
    if jsonb_typeof(p->'design'->'rooms') <> 'array' or jsonb_typeof(p->'design'->'items') <> 'array' then
      raise exception 'design harus berisi rooms[] dan items[].'; end if;
    for r in select * from jsonb_array_elements(p->'design'->'items') loop
      if coalesce(r->>'sku','') <> '' then perform rc_item(r->>'sku');
      elsif coalesce(r->>'symbol','') = '' then raise exception 'Tiap benda di denah butuh symbol atau sku.'; end if;
      if jsonb_typeof(r->'x') is distinct from 'number' or jsonb_typeof(r->'y') is distinct from 'number' then
        raise exception 'Posisi x dan y harus angka (meter).'; end if;
    end loop;
    if coalesce(p->>'customer','') <> '' then
      insert into customers (name) values (p->>'customer') on conflict (name) do nothing;
      select id into cid from customers where name = p->>'customer';
    end if;
    if p->>'id' is null then
      insert into designs (name, customer_id, data, updated_by)
        values (coalesce(nullif(p->>'name',''), 'Denah baru'), cid, p->'design', me.email) returning * into ds;
    else
      update designs set data = p->'design', name = coalesce(nullif(p->>'name',''), name),
        customer_id = coalesce(cid, customer_id), rev = rev + 1, updated_by = me.email, updated_at = now()
        where id = (p->>'id')::bigint and rev = (p->>'rev')::int returning * into ds;
      if ds.id is null then raise exception 'Denah sudah diubah orang lain. Muat ulang dulu (kirim rev terbaru).'; end if;
    end if;
    return jsonb_build_object('id', ds.id, 'rev', ds.rev);

  when 'settings.get' then
    return (select to_jsonb(s) - 'id' from settings s);

  when 'settings.save' then
    perform rc_need(me.role, 'owner');
    update settings set company = coalesce(d->>'company', company), address = coalesce(d->>'address', address),
      phone = coalesce(d->>'phone', phone), terms = coalesce(d->>'terms', terms),
      tax_pct = coalesce(nullif(d->>'tax_pct','')::numeric, tax_pct);
    return '{"ok":true}';

  when 'dashboard' then
    return jsonb_build_object(
      'sku', (select count(*) from items),
      'habis', (select count(*) from items where rc_on_hand(id, null) - rc_reserved(id, null) <= 0),
      'menipis', (select count(*) from items where rc_on_hand(id, null) - rc_reserved(id, null) > 0
        and rc_on_hand(id, null) - rc_reserved(id, null) < min_stock),
      'nilai_stok_jual', (select coalesce(sum(rc_on_hand(id, null) * sell_price), 0) from items),
      'sku_tanpa_harga', (select count(*) from items where sell_price is null),
      'per_status', (select coalesce(jsonb_agg(x), '[]') from (
        select status, count(*) jumlah, sum((rc_quote(id, false)->>'total')::numeric) nilai
        from quotations group by status order by status) x),
      'per_bulan', (select coalesce(jsonb_agg(x), '[]') from (
        select to_char(created_at, 'YYYY-MM') bulan, sum((rc_quote(id, false)->>'total')::numeric) nilai, count(*) jumlah
        from quotations where status in ('deal','selesai') group by 1 order by 1) x),
      'piutang', (select coalesce(sum((rc_quote(id, false)->>'total')::numeric - (rc_quote(id, false)->>'paid')::numeric), 0)
        from quotations where status in ('deal','selesai')),
      'perlu_dipesan', (select coalesce(jsonb_agg(x), '[]') from (
        select sku, name, rc_on_hand(id, null) - rc_reserved(id, null) tersedia, min_stock from items
        where rc_on_hand(id, null) - rc_reserved(id, null) < greatest(min_stock, 1) order by sku limit 20) x))
      || case when see_cost then jsonb_build_object('nilai_stok_modal',
        (select coalesce(sum(rc_on_hand(id, null) * cost), 0) from items)) else '{}' end;

  else raise exception 'Aksi tidak dikenal: %', action;
  end case;
end $$;

-- Kunci semuanya; hanya rc() yang boleh dipanggil pengguna yang login.
do $$ declare t text; begin
  foreach t in array array['members','warehouses','vendors','customers','items','item_relations','designs',
    'quotations','quotation_lines','payments','movements','settings','audit_log'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on all tables in schema public from anon, authenticated;
    revoke all on all sequences in schema public from anon, authenticated;
    revoke execute on all functions in schema public from public, anon, authenticated;
    grant execute on function rc(text, jsonb) to authenticated;
  end if;
end $$;
$rcmig$;
      insert into rc_migrations values ('0001_voltcraft.sql');
    end if;
    raise notice 'dipasang: 0001_voltcraft.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0002_tugas.sql') then
    if to_regclass('public.tasks') is not null then
      insert into rc_migrations values ('0002_tugas.sql');
    else
    execute $rcmig$
-- Papan tugas proyek. rc() lama menjadi rc_core(); rc() baru menangani task.* lalu meneruskan sisanya.
create table tasks (
  id bigserial primary key, project text not null check (project <> ''), title text not null check (title <> ''),
  status text not null default 'todo' check (status in ('todo','doing','review','done')),
  checklist jsonb not null default '[]' check (jsonb_typeof(checklist) = 'array'),
  assignee text, due date, tags text, note text,
  updated_by text, updated_at timestamptz not null default now());
create trigger audit after insert or update or delete on tasks for each row execute function rc_audit();

alter function rc(text, jsonb) rename to rc_core;

create function rc(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare me members; t tasks;
begin
  if action not like 'task.%' then return rc_core(action, p); end if;
  perform set_config('rc.via', coalesce(p->>'_via', 'web'), true);
  select * into me from members where lower(email) = lower(rc_email()) and active;
  if me.email is null then raise exception 'Akun % belum terdaftar di Team.', coalesce(rc_email(), '(belum login)'); end if;

  if action = 'task.list' then
    return (select coalesce(jsonb_agg(to_jsonb(x) order by x.due nulls last, x.id), '[]') from tasks x
      where coalesce(p->>'project', '') = '' or lower(x.project) = lower(p->>'project'));
  end if;
  perform rc_need(me.role, 'gudang,sales,designer');
  if p->>'id' is not null then
    select * into t from tasks where id = (p->>'id')::bigint for update;
    if t.id is null then raise exception 'Tugas % tidak ditemukan.', p->>'id'; end if;
  end if;

  if action = 'task.delete' then
    delete from tasks where id = t.id;
    return jsonb_build_object('id', t.id);
  elsif action <> 'task.save' then raise exception 'Aksi tidak dikenal: %', action;
  end if;

  -- hanya kolom yang dikirim yang berubah
  if p ? 'project' then t.project := trim(p->>'project'); end if;
  if p ? 'title' then t.title := trim(p->>'title'); end if;
  if p ? 'status' then t.status := p->>'status'; end if;
  if p ? 'checklist' then t.checklist := p->'checklist'; end if;
  if p ? 'assignee' then t.assignee := nullif(p->>'assignee', ''); end if;
  if p ? 'due' then t.due := nullif(p->>'due', '')::date; end if;
  if p ? 'tags' then t.tags := nullif(p->>'tags', ''); end if;
  if p ? 'note' then t.note := nullif(p->>'note', ''); end if;
  if coalesce(t.project, '') = '' or coalesce(t.title, '') = '' then raise exception 'Proyek dan judul tugas wajib diisi.'; end if;

  if t.id is null then
    insert into tasks (project, title, status, checklist, assignee, due, tags, note, updated_by)
    values (t.project, t.title, coalesce(t.status, 'todo'), coalesce(t.checklist, '[]'), t.assignee, t.due, t.tags, t.note, me.email)
    returning * into t;
  else
    update tasks set project = t.project, title = t.title, status = t.status, checklist = t.checklist,
      assignee = t.assignee, due = t.due, tags = t.tags, note = t.note, updated_by = me.email, updated_at = now()
    where id = t.id returning * into t;
  end if;
  return to_jsonb(t);
end $$;

alter table tasks enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on tasks, tasks_id_seq from anon, authenticated;
    revoke execute on function rc_core(text, jsonb), rc(text, jsonb) from public, anon, authenticated;
    grant execute on function rc(text, jsonb) to authenticated;
  end if;
end $$;
$rcmig$;
      insert into rc_migrations values ('0002_tugas.sql');
    end if;
    raise notice 'dipasang: 0002_tugas.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0003_inventory.sql') then
    if to_regclass('public.purchase_orders') is not null then
      insert into rc_migrations values ('0003_inventory.sql');
    else
    execute $rcmig$
-- Inventory: purchase order dan stok opname. rc() sebelumnya menjadi rc_tasks(); rc() baru menangani po.* dan opname.*.
create table purchase_orders (
  id bigserial primary key, number text unique,
  vendor_id bigint not null references vendors, warehouse_id bigint not null references warehouses,
  status text not null default 'draft' check (status in ('draft','dipesan','diterima','batal')),
  lines jsonb not null default '[]' check (jsonb_typeof(lines) = 'array'), note text,
  created_at timestamptz not null default now(), updated_by text, updated_at timestamptz not null default now());
create table opnames (
  id bigserial primary key, number text unique, warehouse_id bigint not null references warehouses,
  status text not null default 'draft' check (status in ('draft','selesai','batal')),
  lines jsonb not null default '[]' check (jsonb_typeof(lines) = 'array'), note text,
  created_at timestamptz not null default now(), updated_by text, updated_at timestamptz not null default now());
create trigger audit after insert or update or delete on purchase_orders for each row execute function rc_audit();
create trigger audit after insert or update or delete on opnames for each row execute function rc_audit();

alter function rc(text, jsonb) rename to rc_tasks;

create function rc(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me members; see_cost boolean; po purchase_orders; so opnames; it items; l jsonb;
  clean jsonb := '[]'; seen bigint[] := '{}'; vid bigint; wh bigint; qty numeric; price numeric; have numeric; st text;
begin
  if action not like 'po.%' and action not like 'opname.%' then return rc_tasks(action, p); end if;
  perform set_config('rc.via', coalesce(p->>'_via', 'web'), true);
  select * into me from members where lower(email) = lower(rc_email()) and active;
  if me.email is null then raise exception 'Akun % belum terdaftar di Team.', coalesce(rc_email(), '(belum login)'); end if;
  see_cost := me.role in ('owner','admin');

  if action = 'po.list' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'number', o.number, 'date', o.created_at::date,
        'vendor', v.name, 'warehouse', w.code, 'status', o.status, 'note', o.note,
        'lines', (select coalesce(jsonb_agg(jsonb_build_object('sku', i.sku, 'name', i.name, 'qty', (x->>'qty')::numeric)
            || case when see_cost then jsonb_build_object('cost', (x->>'cost')::numeric) else '{}' end order by n), '[]')
          from jsonb_array_elements(o.lines) with ordinality t(x, n) join items i on i.id = (x->>'item')::bigint))
        || case when see_cost then jsonb_build_object('total', (select coalesce(sum((x->>'qty')::numeric * coalesce((x->>'cost')::numeric, 0)), 0)
          from jsonb_array_elements(o.lines) x)) else '{}' end order by o.id desc), '[]')
      from purchase_orders o join vendors v on v.id = o.vendor_id join warehouses w on w.id = o.warehouse_id);
  elsif action = 'opname.list' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'number', o.number, 'date', o.created_at::date,
        'warehouse', w.code, 'status', o.status, 'note', o.note,
        -- draft membandingkan dengan stok sekarang; yang sudah selesai memakai stok saat diposting
        'lines', (select coalesce(jsonb_agg(jsonb_build_object('sku', i.sku, 'name', i.name, 'counted', (x->>'counted')::numeric,
            'system', coalesce((x->>'system')::numeric, rc_on_hand(i.id, o.warehouse_id))) order by i.sku), '[]')
          from jsonb_array_elements(o.lines) x join items i on i.id = (x->>'item')::bigint)) order by o.id desc), '[]')
      from opnames o join warehouses w on w.id = o.warehouse_id);
  end if;

  perform rc_need(me.role, 'gudang');

  if action = 'po.save' then
    if p->>'id' is not null then
      select * into po from purchase_orders where id = (p->>'id')::bigint for update;
      if po.id is null then raise exception 'PO tidak ditemukan.'; end if;
      if po.status <> 'draft' then raise exception 'PO berstatus % tidak bisa diubah.', po.status; end if;
    end if;
    if p ? 'vendor' then
      if coalesce(trim(p->>'vendor'), '') = '' then raise exception 'Vendor wajib diisi.'; end if;
      insert into vendors (name) values (trim(p->>'vendor')) on conflict (name) do nothing;
      select id into po.vendor_id from vendors where name = trim(p->>'vendor');
    end if;
    if p ? 'warehouse' then po.warehouse_id := rc_wh(p->>'warehouse'); end if;
    if po.vendor_id is null or po.warehouse_id is null then raise exception 'Vendor dan gudang wajib diisi.'; end if;
    if p ? 'note' then po.note := nullif(p->>'note', ''); end if;
    if p ? 'lines' then
      for l in select * from jsonb_array_elements(p->'lines') loop
        it := rc_item(l->>'sku'); qty := (l->>'qty')::numeric;
        if it.id = any(seen) then raise exception 'SKU % tertulis dua kali.', it.sku; end if;
        seen := seen || it.id;
        if qty is null or qty <= 0 then raise exception 'Jumlah % harus lebih dari 0.', it.sku; end if;
        -- yang tidak boleh melihat harga modal: pertahankan harga lama, atau pakai harga modal barang
        price := case when see_cost and coalesce(l->>'cost', '') <> '' then (l->>'cost')::numeric
          else coalesce((select (x->>'cost')::numeric from jsonb_array_elements(coalesce(po.lines, '[]')) x where (x->>'item')::bigint = it.id), it.cost) end;
        if price < 0 then raise exception 'Harga % tidak boleh negatif.', it.sku; end if;
        clean := clean || jsonb_build_object('item', it.id, 'qty', qty, 'cost', price);
      end loop;
      po.lines := clean;
    end if;
    if po.id is null then
      insert into purchase_orders (vendor_id, warehouse_id, lines, note, updated_by)
      values (po.vendor_id, po.warehouse_id, coalesce(po.lines, '[]'), po.note, me.email) returning * into po;
      update purchase_orders set number = 'PO' || to_char(current_date, 'YYMM') || '-' || lpad(po.id::text, greatest(3, length(po.id::text)), '0')
        where id = po.id returning * into po;
    else
      update purchase_orders set vendor_id = po.vendor_id, warehouse_id = po.warehouse_id, lines = po.lines, note = po.note,
        updated_by = me.email, updated_at = now() where id = po.id returning * into po;
    end if;
    return jsonb_build_object('id', po.id, 'number', po.number);

  elsif action = 'po.status' then
    select * into po from purchase_orders where id = (p->>'id')::bigint for update;
    if po.id is null then raise exception 'PO tidak ditemukan.'; end if;
    st := p->>'status';
    if not coalesce((po.status = 'draft' and st in ('dipesan','batal')) or (po.status = 'dipesan' and st in ('diterima','batal')), false) then
      raise exception 'PO berstatus % tidak bisa menjadi %.', po.status, st; end if;
    if st <> 'batal' and jsonb_array_length(po.lines) = 0 then raise exception 'PO masih kosong.'; end if;
    if st = 'diterima' then
      for l in select * from jsonb_array_elements(po.lines) loop
        perform rc_move('masuk', (l->>'item')::bigint, null, po.warehouse_id, (l->>'qty')::numeric, po.number, 'terima purchase order');
      end loop;
    end if;
    update purchase_orders set status = st, updated_by = me.email, updated_at = now() where id = po.id;
    return jsonb_build_object('id', po.id, 'status', st);

  elsif action = 'opname.save' then
    if p->>'id' is not null then
      select * into so from opnames where id = (p->>'id')::bigint for update;
      if so.id is null then raise exception 'Stok opname tidak ditemukan.'; end if;
      if so.status <> 'draft' then raise exception 'Stok opname berstatus % tidak bisa diubah.', so.status; end if;
      if p ? 'lines' then
        for l in select * from jsonb_array_elements(p->'lines') loop
          it := rc_item(l->>'sku'); qty := nullif(l->>'counted', '')::numeric;
          if it.id = any(seen) then raise exception 'SKU % tertulis dua kali.', it.sku; end if;
          seen := seen || it.id;
          if qty < 0 then raise exception 'Jumlah fisik % tidak boleh negatif.', it.sku; end if;
          clean := clean || jsonb_build_object('item', it.id, 'counted', qty);
        end loop;
        so.lines := clean;
      end if;
      update opnames set lines = so.lines, note = case when p ? 'note' then nullif(p->>'note', '') else note end,
        updated_by = me.email, updated_at = now() where id = so.id returning * into so;
    else
      wh := rc_wh(p->>'warehouse');
      insert into opnames (warehouse_id, note, lines, updated_by)
      select wh, nullif(p->>'note', ''), coalesce(jsonb_agg(jsonb_build_object('item', id, 'counted', null) order by sku), '[]'), me.email from items
      returning * into so;
      update opnames set number = 'SO' || to_char(current_date, 'YYMM') || '-' || lpad(so.id::text, greatest(3, length(so.id::text)), '0')
        where id = so.id returning * into so;
    end if;
    return jsonb_build_object('id', so.id, 'number', so.number);

  elsif action = 'opname.status' then
    select * into so from opnames where id = (p->>'id')::bigint for update;
    if so.id is null then raise exception 'Stok opname tidak ditemukan.'; end if;
    st := p->>'status';
    if so.status <> 'draft' or st is null or st not in ('selesai','batal') then raise exception 'Stok opname berstatus % tidak bisa menjadi %.', so.status, st; end if;
    if st = 'selesai' then
      if not exists (select 1 from jsonb_array_elements(so.lines) x where x->>'counted' is not null) then
        raise exception 'Belum ada barang yang dihitung.'; end if;
      -- barang yang tidak dihitung dibiarkan apa adanya
      for l in select * from jsonb_array_elements(so.lines) loop
        qty := (l->>'counted')::numeric;
        if qty is null then clean := clean || l; continue; end if;
        have := rc_on_hand((l->>'item')::bigint, so.warehouse_id);
        if qty > have then perform rc_move('koreksi', (l->>'item')::bigint, null, so.warehouse_id, qty - have, so.number, 'stok opname');
        elsif qty < have then perform rc_move('koreksi', (l->>'item')::bigint, so.warehouse_id, null, have - qty, so.number, 'stok opname');
        end if;
        clean := clean || (l || jsonb_build_object('system', have));
      end loop;
      so.lines := clean;
    end if;
    update opnames set status = st, lines = so.lines, updated_by = me.email, updated_at = now() where id = so.id;
    return jsonb_build_object('id', so.id, 'status', st);
  end if;
  raise exception 'Aksi tidak dikenal: %', action;
end $$;

alter table purchase_orders enable row level security;
alter table opnames enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on purchase_orders, purchase_orders_id_seq, opnames, opnames_id_seq from anon, authenticated;
    revoke execute on function rc_tasks(text, jsonb), rc(text, jsonb) from public, anon, authenticated;
    grant execute on function rc(text, jsonb) to authenticated;
  end if;
end $$;
$rcmig$;
      insert into rc_migrations values ('0003_inventory.sql');
    end if;
    raise notice 'dipasang: 0003_inventory.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0004_log_rentang.sql') then
    if to_regprocedure('public.rc_inventory(text,jsonb)') is not null then
      insert into rc_migrations values ('0004_log_rentang.sql');
    else
    execute $rcmig$
-- Log aktivitas akun bisa diminta per rentang tanggal (since/until), supaya web tidak mengunduh semuanya.
-- Jalankan setelah 0003. rc() sebelumnya menjadi rc_inventory().
alter function rc(text, jsonb) rename to rc_inventory;

create function rc(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare me members;
begin
  if action <> 'log.audit' then return rc_inventory(action, p); end if;
  perform set_config('rc.via', coalesce(p->>'_via', 'web'), true);
  select * into me from members where lower(email) = lower(rc_email()) and active;
  if me.email is null then raise exception 'Akun % belum terdaftar di Team.', coalesce(rc_email(), '(belum login)'); end if;
  perform rc_need(me.role, 'owner');
  return (select coalesce(jsonb_agg(x), '[]') from (
    select id, ts, actor, via, tbl, al.action, row_key, before, after from audit_log al
    where (coalesce(p->>'tbl','') = '' or tbl = p->>'tbl')
      and (coalesce(p->>'actor','') = '' or actor ilike p->>'actor')
      and (coalesce(p->>'since','') = '' or ts >= (p->>'since')::date)
      and (coalesce(p->>'until','') = '' or ts < (p->>'until')::date + 1)
    order by id desc limit least(coalesce((p->>'limit')::int, 300), 2000)) x);
end $$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke execute on function rc_inventory(text, jsonb), rc(text, jsonb) from public, anon, authenticated;
    grant execute on function rc(text, jsonb) to authenticated;
  end if;
end $$;
$rcmig$;
      insert into rc_migrations values ('0004_log_rentang.sql');
    end if;
    raise notice 'dipasang: 0004_log_rentang.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0005_kode_gudang.sql') then
    if exists (select 1 from pg_constraint where conname = 'kode_gudang_hanya_huruf_angka') then
      insert into rc_migrations values ('0005_kode_gudang.sql');
    else
    execute $rcmig$
-- Kode gudang tampil di halaman web, jadi tanda kutip, < > dan sejenisnya ditolak.
-- "not valid": hanya berlaku untuk baris baru atau yang diubah, data lama tidak membuat migrasi gagal.
alter table warehouses add constraint kode_gudang_hanya_huruf_angka
  check (code ~ '^[A-Za-z0-9 _./-]+$') not valid;
$rcmig$;
      insert into rc_migrations values ('0005_kode_gudang.sql');
    end if;
    raise notice 'dipasang: 0005_kode_gudang.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0006_grup_brand.sql') then
    if to_regclass('public.item_groups') is not null then
      insert into rc_migrations values ('0006_grup_brand.sql');
    else
    execute $rcmig$
-- Master Grup dan Brand, supaya di tabel barang dipilih, bukan diketik. rc() sebelumnya menjadi rc_log().
create table item_groups (name text primary key);
create table brands (name text primary key);
create unique index item_groups_nama on item_groups (lower(name));
create unique index brands_nama on brands (lower(name));
insert into item_groups select distinct trim(grp) from items where trim(grp) <> '' on conflict do nothing;
insert into brands select distinct trim(brand) from items where trim(brand) <> '' on conflict do nothing;

-- barang dari chat atau import dengan nama baru ikut terdaftar; beda huruf besar mengikuti ejaan di master
create function rc_item_master() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if trim(new.grp) <> '' then
    insert into item_groups values (trim(new.grp)) on conflict do nothing;
    select name into new.grp from item_groups where lower(name) = lower(trim(new.grp));
  end if;
  if trim(new.brand) <> '' then
    insert into brands values (trim(new.brand)) on conflict do nothing;
    select name into new.brand from brands where lower(name) = lower(trim(new.brand));
  end if;
  return new;
end $$;
create trigger item_master before insert or update of grp, brand on items for each row execute function rc_item_master();

alter function rc(text, jsonb) rename to rc_log;

create function rc(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare me members; entity text := p->>'entity'; nama text := trim(coalesce(p->'data'->>'name', ''));
begin
  if action not in ('master.list', 'master.save') or coalesce(entity, '') not in ('groups', 'brands') then return rc_log(action, p); end if;
  perform set_config('rc.via', coalesce(p->>'_via', 'web'), true);
  select * into me from members where lower(email) = lower(rc_email()) and active;
  if me.email is null then raise exception 'Akun % belum terdaftar di Team.', coalesce(rc_email(), '(belum login)'); end if;
  if action = 'master.save' then
    perform rc_need(me.role, 'gudang');
    if nama = '' then raise exception 'Nama wajib diisi.'; end if;
    if entity = 'groups' then insert into item_groups values (nama) on conflict do nothing;
    else insert into brands values (nama) on conflict do nothing; end if;
    return jsonb_build_object('name', nama);
  end if;
  if entity = 'groups' then return (select coalesce(jsonb_agg(to_jsonb(g) order by g.name), '[]') from item_groups g); end if;
  return (select coalesce(jsonb_agg(to_jsonb(b) order by b.name), '[]') from brands b);
end $$;

alter table item_groups enable row level security;
alter table brands enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on item_groups, brands from anon, authenticated;
    revoke execute on function rc_log(text, jsonb), rc(text, jsonb), rc_item_master() from public, anon, authenticated;
    grant execute on function rc(text, jsonb) to authenticated;
  end if;
end $$;
$rcmig$;
      insert into rc_migrations values ('0006_grup_brand.sql');
    end if;
    raise notice 'dipasang: 0006_grup_brand.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0007_fee_quotation.sql') then
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'quotations' and column_name = 'fee_design') then
      insert into rc_migrations values ('0007_fee_quotation.sql');
    else
    execute $rcmig$
-- Pembagian internal per quotation: fee desain, fee testcom, profit bersih. Tidak ikut dicetak ke customer;
-- hanya owner/admin yang melihat dan mengubahnya. rc() sebelumnya menjadi rc_grup().
alter table quotations add column fee_design numeric(16,2) not null default 0 check (fee_design >= 0),
  add column fee_testcom numeric(16,2) not null default 0 check (fee_testcom >= 0),
  add column testcom_by text;

create or replace function rc_quote(qid bigint, show_cost boolean) returns jsonb language sql stable as $$
  select jsonb_build_object('number', q.number, 'rev', q.rev, 'status', q.status,
    'customer', c.name, 'address', c.address, 'project', q.project, 'designer', q.designer,
    'warehouse', w.code, 'date', q.created_at::date, 'valid_until', q.valid_until, 'notes', q.notes,
    'design_id', q.design_id, 'discount_pct', q.discount_pct, 'tax_pct', q.tax_pct,
    'lines', (select coalesce(jsonb_agg(jsonb_build_object('sku', i.sku, 'name', i.name, 'room', l.room,
        'qty', l.qty, 'uom', i.uom, 'price', l.price, 'total', l.qty * l.price) order by l.id), '[]')
      from quotation_lines l join items i on i.id = l.item_id where l.quotation_id = q.id),
    'subtotal', t.sub,
    'discount', round(t.sub * q.discount_pct / 100, 2),
    'tax', round(t.sub * (1 - q.discount_pct / 100) * q.tax_pct / 100, 2),
    'total', round(t.sub * (1 - q.discount_pct / 100), 2) + round(t.sub * (1 - q.discount_pct / 100) * q.tax_pct / 100, 2),
    'paid', (select coalesce(sum(amount), 0) from payments where quotation_id = q.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'date', p.paid_on, 'amount', p.amount,
        'ref', p.ref, 'actor', p.actor, 'note', p.note, 'reverses', p.reverses,
        'reversed', exists (select 1 from payments x where x.reverses = p.id)) order by p.id), '[]')
      from payments p where p.quotation_id = q.id),
    'company', (select to_jsonb(s) - 'id' from settings s))
    || case when show_cost then jsonb_build_object('fee_design', q.fee_design, 'fee_testcom', q.fee_testcom, 'testcom_by', q.testcom_by) else '{}' end
    || case when show_cost and t.complete then jsonb_build_object('hpp', t.hpp,
      'gross_profit', round(t.sub * (1 - q.discount_pct / 100), 2) - t.hpp,
      'net_profit', round(t.sub * (1 - q.discount_pct / 100), 2) - t.hpp - q.fee_design - q.fee_testcom) else '{}' end
  from quotations q join customers c on c.id = q.customer_id join warehouses w on w.id = q.warehouse_id,
  lateral (select coalesce(sum(qty * price), 0) sub, coalesce(sum(qty * cost), 0) hpp,
    bool_and(cost is not null) complete from quotation_lines where quotation_id = q.id) t
  where q.id = qid $$;

alter function rc(text, jsonb) rename to rc_grup;

create function rc(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; qid bigint;
begin
  r := rc_grup(action, p); -- login, role, dan isi quotation diperiksa di sini
  if action <> 'quote.save' or not exists (select 1 from members where lower(email) = lower(rc_email()) and active and role in ('owner','admin')) then return r; end if;
  update quotations set
    fee_design = case when p ? 'fee_design' then coalesce(nullif(p->>'fee_design', '')::numeric, 0) else fee_design end,
    fee_testcom = case when p ? 'fee_testcom' then coalesce(nullif(p->>'fee_testcom', '')::numeric, 0) else fee_testcom end,
    testcom_by = case when p ? 'testcom_by' then p->>'testcom_by' else testcom_by end
  where number = r->>'number' returning id into qid;
  return rc_quote(qid, true) || jsonb_build_object('warnings', r->'warnings');
end $$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke execute on function rc_grup(text, jsonb), rc(text, jsonb), rc_quote(bigint, boolean) from public, anon, authenticated;
    grant execute on function rc(text, jsonb) to authenticated;
  end if;
end $$;
$rcmig$;
      insert into rc_migrations values ('0007_fee_quotation.sql');
    end if;
    raise notice 'dipasang: 0007_fee_quotation.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0008_hold_proyek.sql') then
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'quotations' and column_name = 'hold_from') then
      insert into rc_migrations values ('0008_hold_proyek.sql');
    else
    execute $rcmig$
-- Status hold, barang keluar dari gudang pilihan, dan purchase order yang tahu proyeknya.
-- rc() sebelumnya menjadi rc_fee().
alter table quotations drop constraint quotations_status_check;
alter table quotations add constraint quotations_status_check
  check (status in ('draft','disetujui','terkirim','deal','selesai','batal','hold')), add column hold_from text;
alter table purchase_orders add column quotation_id bigint references quotations;

alter function rc(text, jsonb) rename to rc_fee;

create function rc(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare me members; q quotations; qid bigint; r jsonb; st text := p->>'status'; kurang text;
begin
  if action not in ('quote.status', 'quote.stock', 'po.save', 'po.list') then return rc_fee(action, p); end if;
  perform set_config('rc.via', coalesce(p->>'_via', 'web'), true);
  select * into me from members where lower(email) = lower(rc_email()) and active;
  if me.email is null then raise exception 'Akun % belum terdaftar di Team.', coalesce(rc_email(), '(belum login)'); end if;

  if action = 'po.list' then
    return (select coalesce(jsonb_agg(t.x || jsonb_build_object('quotation', qt.number, 'project', qt.project,
        'customer', c.name, 'quotation_status', qt.status) order by t.n), '[]')
      from jsonb_array_elements(rc_fee(action, p)) with ordinality t(x, n)
      join purchase_orders o on o.id = (t.x->>'id')::bigint
      left join quotations qt on qt.id = o.quotation_id left join customers c on c.id = qt.customer_id);
  end if;

  if action = 'po.save' then
    if coalesce(p->>'quotation', '') <> '' then
      select id into qid from quotations where number = p->>'quotation';
      if qid is null then raise exception 'Quotation % tidak ada.', p->>'quotation'; end if;
    end if;
    r := rc_fee(action, p);
    if p ? 'quotation' then update purchase_orders set quotation_id = qid where id = (r->>'id')::bigint; end if;
    return r;
  end if;

  select * into q from quotations where number = p->>'number' for update;
  if q.id is null then raise exception 'Quotation % tidak ada.', p->>'number'; end if;

  if action = 'quote.stock' then
    -- "tersedia" tidak memotong pesanan quotation ini sendiri
    return (with need as (select l.item_id, sum(l.qty) qty from quotation_lines l where l.quotation_id = q.id group by 1),
      per as (select n.item_id, n.qty, w.id wh, w.code,
          rc_on_hand(n.item_id, w.id) - rc_reserved(n.item_id, w.id) + case when q.status = 'deal' and q.warehouse_id = w.id then n.qty else 0 end avail
        from need n cross join warehouses w),
      rows as (select i.sku, i.name, v.name vendor, p1.qty, jsonb_object_agg(p1.code, p1.avail) per_wh,
          greatest(p1.qty - max(p1.avail) filter (where p1.wh = q.warehouse_id), 0) short,
          (select coalesce(sum((x->>'qty')::numeric), 0) from purchase_orders o, jsonb_array_elements(o.lines) x
            where o.quotation_id = q.id and o.status in ('draft', 'dipesan') and (x->>'item')::bigint = i.id) on_order
        from per p1 join items i on i.id = p1.item_id left join vendors v on v.id = i.vendor_id group by i.id, v.name, p1.qty)
      select jsonb_build_object('number', q.number, 'status', q.status, 'project', q.project,
        'customer', (select name from customers where id = q.customer_id),
        'warehouse', (select code from warehouses where id = q.warehouse_id),
        'ready', coalesce(bool_and(short = 0), true),
        'lines', coalesce(jsonb_agg(jsonb_build_object('sku', sku, 'name', name, 'vendor', vendor, 'need', qty, 'per_wh', per_wh,
          'short', short, 'on_order', on_order) order by sku), '[]'),
        'orders', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'number', o.number, 'status', o.status, 'vendor', v.name,
            'warehouse', w.code) order by o.id), '[]')
          from purchase_orders o join vendors v on v.id = o.vendor_id join warehouses w on w.id = o.warehouse_id where o.quotation_id = q.id))
      from rows);
  end if;

  if st in ('hold', 'lanjut') then
    perform rc_need(me.role, 'sales');
    if st = 'hold' then
      if q.status not in ('draft', 'disetujui', 'terkirim', 'deal') then raise exception 'Quotation berstatus % tidak bisa di-hold.', q.status; end if;
      update quotations set status = 'hold', hold_from = q.status where id = q.id;
    else
      if q.status <> 'hold' then raise exception 'Quotation % tidak sedang hold.', q.number; end if;
      update quotations set status = q.hold_from, hold_from = null where id = q.id;
    end if;
    return jsonb_build_object('number', q.number, 'status', case when st = 'hold' then 'hold' else q.hold_from end, 'stok_kurang', '[]'::jsonb);
  end if;

  if st in ('deal', 'selesai') then
    if coalesce(p->>'wh', '') <> '' then
      q.warehouse_id := rc_wh(p->>'wh'); -- gagal di bawah = seluruh perubahan dibatalkan
      update quotations set warehouse_id = q.warehouse_id where id = q.id;
    end if;
    if st = 'selesai' and q.status = 'deal' then
      select string_agg(format('%s kurang %s', i.sku, trim_scale(n.qty - (rc_on_hand(i.id, q.warehouse_id) - rc_reserved(i.id, q.warehouse_id) + n.qty))), ', ' order by i.sku)
        into kurang
        from (select item_id, sum(qty) qty from quotation_lines where quotation_id = q.id group by 1) n join items i on i.id = n.item_id
        where rc_on_hand(i.id, q.warehouse_id) - rc_reserved(i.id, q.warehouse_id) < 0;
      if kurang is not null then
        raise exception 'Stok gudang % tidak cukup: %. Mutasi dari gudang lain atau buat order dulu.',
          (select code from warehouses where id = q.warehouse_id), kurang;
      end if;
    end if;
  end if;
  return rc_fee(action, p);
end $$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke execute on function rc_fee(text, jsonb), rc(text, jsonb) from public, anon, authenticated;
    grant execute on function rc(text, jsonb) to authenticated;
  end if;
end $$;
$rcmig$;
      insert into rc_migrations values ('0008_hold_proyek.sql');
    end if;
    raise notice 'dipasang: 0008_hold_proyek.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0009_task_deal.sql') then
    if to_regprocedure('public.rc_deal_task()') is not null then
      insert into rc_migrations values ('0009_task_deal.sql');
    else
    execute $rcmig$
-- Quotation DEAL otomatis menjadi tugas proyek, supaya terlihat sudah mulai dikerjakan atau belum.
-- Tugasnya dikenali dari label = nomor quotation, dan tidak pernah dihapus otomatis. Isinya dua bahasa (Indonesia / English).
create function rc_deal_task() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'deal' and not exists (select 1 from tasks where tags = new.number) then
    insert into tasks (project, title, checklist, assignee, tags, updated_by)
    values (coalesce(nullif(new.project, ''), (select name from customers where id = new.customer_id)),
      'Pekerjaan / Work ' || new.number,
      '[{"t":"Siapkan barang / Prepare goods","done":false},{"t":"Pasang / Install","done":false},{"t":"Tes dan commissioning / Testing and commissioning","done":false},{"t":"Serah terima / Handover","done":false}]',
      nullif(new.testcom_by, ''), new.number, rc_email());
  end if;
  return new;
end $$;
create trigger deal_task after update of status on quotations for each row
  when (old.status is distinct from new.status) execute function rc_deal_task();

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke execute on function rc_deal_task() from public, anon, authenticated;
  end if;
end $$;

-- quotation yang sudah DEAL sebelum migrasi ini
insert into tasks (project, title, checklist, assignee, tags)
select coalesce(nullif(q.project, ''), c.name), 'Pekerjaan / Work ' || q.number,
  '[{"t":"Siapkan barang / Prepare goods","done":false},{"t":"Pasang / Install","done":false},{"t":"Tes dan commissioning / Testing and commissioning","done":false},{"t":"Serah terima / Handover","done":false}]',
  nullif(q.testcom_by, ''), q.number
from quotations q join customers c on c.id = q.customer_id
where q.status = 'deal' and not exists (select 1 from tasks t where t.tags = q.number);
$rcmig$;
      insert into rc_migrations values ('0009_task_deal.sql');
    end if;
    raise notice 'dipasang: 0009_task_deal.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0010_revisi_aman.sql') then
    if to_regprocedure('public.rc_hold(text,jsonb)') is not null then
      insert into rc_migrations values ('0010_revisi_aman.sql');
    else
    execute $rcmig$
-- Dua orang (atau Claude dan Codex) merevisi quotation yang sama: yang memegang versi lama ditolak,
-- bukan diam-diam menimpa. rc() sebelumnya menjadi rc_hold().
alter function rc(text, jsonb) rename to rc_hold;

create function rc(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare now_rev int;
begin
  if action = 'quote.save' and coalesce(p->>'number', '') <> '' and coalesce(p->>'rev', '') <> ''
    and exists (select 1 from members where lower(email) = lower(rc_email()) and active) then
    select rev into now_rev from quotations where number = p->>'number' for update;
    if now_rev <> (p->>'rev')::int then
      raise exception 'Quotation % sudah diubah orang lain (sekarang rev %). Muat ulang dulu, lalu ulangi perubahanmu.', p->>'number', now_rev;
    end if;
  end if;
  return rc_hold(action, p);
end $$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke execute on function rc_hold(text, jsonb), rc(text, jsonb) from public, anon, authenticated;
    grant execute on function rc(text, jsonb) to authenticated;
  end if;
end $$;
$rcmig$;
      insert into rc_migrations values ('0010_revisi_aman.sql');
    end if;
    raise notice 'dipasang: 0010_revisi_aman.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0011_nomor_quotation.sql') then
    if to_regprocedure('public.rc_quote_number()') is not null then
      insert into rc_migrations values ('0011_nomor_quotation.sql');
    else
    execute $rcmig$
-- Nomor quotation dipotong jadi 3 digit (lpad), jadi quotation ke-1000 dalam sebulan bentrok dengan nomor lama.
create function rc_quote_number() returns trigger language plpgsql set search_path = public as $$
declare st text := split_part(new.number, '-', 1) || '-'; last int;
begin
  select max(substr(number, length(st) + 1)::int) into last from quotations where number like st || '%';
  if last >= 999 then new.number := st || (last + 1); end if;
  return new;
end $$;

create trigger rc_quote_number before insert on quotations for each row execute function rc_quote_number();
$rcmig$;
      insert into rc_migrations values ('0011_nomor_quotation.sql');
    end if;
    raise notice 'dipasang: 0011_nomor_quotation.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0012_keamanan.sql') then
    if exists (select 1 from pg_proc where oid = to_regprocedure('public.rc_quote_number()') and not has_function_privilege('public', oid, 'execute')) then
      insert into rc_migrations values ('0012_keamanan.sql');
    else
    execute $rcmig$
-- Pengerasan dari Supabase Security Advisor: search_path fungsi pembantu dikunci, dan fungsi trigger nomor quotation tidak bisa dipanggil langsung.
do $$ declare f regprocedure; begin
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace and proname like 'rc\_%' and proconfig is null loop
    execute format('alter function %s set search_path = public', f);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke execute on function rc_quote_number() from public, anon, authenticated;
  end if;
end $$;
$rcmig$;
      insert into rc_migrations values ('0012_keamanan.sql');
    end if;
    raise notice 'dipasang: 0012_keamanan.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0013_halaman.sql') then
    if exists (select 1 from pg_proc where proname = 'rc_core' and position('limit (p->>''limit'')::int' in prosrc) > 0) then
      insert into rc_migrations values ('0013_halaman.sql');
    else
    execute $rcmig$
-- Daftar quotation, PO, dan opname bisa diambil per halaman: p.limit dan p.offset dipakai langsung di query.
-- Tanpa limit hasilnya sama seperti sebelumnya (limit null = semua). Query disisipi, bukan disalin ulang.
do $mig$
declare
  batas constant text := $q$order by id desc limit (p->>'limit')::int offset coalesce((p->>'offset')::int, 0)$q$;
  fungsi text; lama text; baru text; isi text; cek text[][];
begin
  cek := array[
    ['rc_core', $q$- 'payments' order by id desc), '[]') from quotations$q$,
      $q$- 'payments' order by id desc), '[]') from (select * from quotations where coalesce(p->>'status','') = '' or status = p->>'status' $q$ || batas || $q$) quotations$q$],
    ['rc_inventory', 'from purchase_orders o join', 'from (select * from purchase_orders ' || batas || ') o join'],
    ['rc_inventory', 'from opnames o join', 'from (select * from opnames ' || batas || ') o join']];
  for i in 1 .. array_length(cek, 1) loop
    fungsi := cek[i][1]; lama := cek[i][2]; baru := cek[i][3];
    isi := pg_get_functiondef(to_regprocedure('public.' || fungsi || '(text,jsonb)'));
    if position(lama in isi) = 0 then raise exception 'Migrasi 0013: potongan query tidak ditemukan di %', fungsi; end if;
    execute replace(isi, lama, baru);
  end loop;
end $mig$;
$rcmig$;
      insert into rc_migrations values ('0013_halaman.sql');
    end if;
    raise notice 'dipasang: 0013_halaman.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0014_log_terkunci.sql') then
    if exists (select 1 from pg_trigger where tgname = 'asli' and tgrelid = to_regclass('public.audit_log')) then
      insert into rc_migrations values ('0014_log_terkunci.sql');
    else
    execute $rcmig$
-- Log hanya bisa ditambah oleh pemicu dan dibaca. Perubahan lewat SQL langsung (mis. konektor di HP) juga tercatat,
-- TRUNCATE ditolak, dan entri log tidak bisa dipalsukan, diubah, atau dihapus.
create or replace function rc_audit() returns trigger language plpgsql security definer set search_path = public as $$
declare b jsonb; a jsonb; r jsonb;
begin
  if tg_op <> 'INSERT' then b := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then a := to_jsonb(new); end if;
  if b is not distinct from a then return null; end if;
  r := coalesce(a, b);
  insert into audit_log (actor, via, tbl, action, row_key, before, after) values (
    coalesce(rc_email(), 'db:' || session_user), coalesce(nullif(current_setting('rc.via', true), ''), 'sql langsung'), tg_table_name, lower(tg_op),
    coalesce(r->>'number', r->>'sku', r->>'email', r->>'code', r->>'name', r->>'id', r->>'item_id'), b, a);
  return null;
end $$;

create trigger audit after insert or update or delete on item_groups for each row execute function rc_audit();
create trigger audit after insert or update or delete on brands for each row execute function rc_audit();
-- transaksi stok yang tidak lewat rc() ikut dicatat
create trigger audit after insert on movements for each row
  when (coalesce(current_setting('rc.via', true), '') = '') execute function rc_audit();
create trigger asli before insert on audit_log for each row when (pg_trigger_depth() = 0) execute function rc_immutable();

do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> 'rc_migrations' loop
    execute format('create trigger utuh before truncate on %I for each statement execute function rc_immutable()', t);
  end loop;
end $$;
$rcmig$;
      insert into rc_migrations values ('0014_log_terkunci.sql');
    end if;
    raise notice 'dipasang: 0014_log_terkunci.sql';
  end if;

  if not exists (select 1 from rc_migrations where name = '0015_avatar.sql') then
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'members' and column_name = 'avatar') then
      insert into rc_migrations values ('0015_avatar.sql');
    else
    execute $rcmig$
-- Avatar anggota: nama ikon pilihan. rc() sebelumnya menjadi rc_revisi(); rc() baru menambah avatar pada 'me' dan menyimpannya.
alter table members add column avatar text check (avatar ~ '^[a-z]{1,20}$');
alter function rc(text, jsonb) rename to rc_revisi;

create function rc(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; d jsonb := coalesce(p->'data', p);
begin
  r := rc_revisi(action, p); -- login dan hak akses diperiksa di sini
  if action = 'me' then
    return r || jsonb_build_object('avatar', (select avatar from members where lower(email) = lower(rc_email())));
  end if;
  if action = 'master.save' and p->>'entity' = 'members' and d ? 'avatar' then
    update members set avatar = nullif(d->>'avatar', '') where lower(email) = lower(d->>'email');
  end if;
  return r;
end $$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke execute on function rc_revisi(text, jsonb), rc(text, jsonb) from public, anon, authenticated;
    grant execute on function rc(text, jsonb) to authenticated;
  end if;
end $$;
$rcmig$;
      insert into rc_migrations values ('0015_avatar.sql');
    end if;
    raise notice 'dipasang: 0015_avatar.sql';
  end if;
end $setup$;

notify pgrst, 'reload schema';

-- Hanya untuk install baru: daftarkan diri sebagai owner. Ganti email dan nama, hapus tanda "--", jalankan.
-- insert into members (email, name, role) values ('email@kamu.com', 'Nama Kamu', 'owner');

select name as terpasang from rc_migrations order by name;
