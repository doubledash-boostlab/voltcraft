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
