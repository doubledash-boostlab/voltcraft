-- Pengerasan dari Supabase Security Advisor: search_path fungsi pembantu dikunci, dan fungsi trigger nomor quotation tidak bisa dipanggil langsung.
do $$ declare f regprocedure; begin
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace and proname like 'rc\_%' and proconfig is null loop
    execute format('alter function %s set search_path = public', f);
  end loop;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke execute on function rc_quote_number() from public, anon, authenticated;
  end if;
end $$;
