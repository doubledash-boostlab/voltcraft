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
