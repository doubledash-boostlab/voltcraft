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
