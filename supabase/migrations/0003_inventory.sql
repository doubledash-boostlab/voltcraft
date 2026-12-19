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
