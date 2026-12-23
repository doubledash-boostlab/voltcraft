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
