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
