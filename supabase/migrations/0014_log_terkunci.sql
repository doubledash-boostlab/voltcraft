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
