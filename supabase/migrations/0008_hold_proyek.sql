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
