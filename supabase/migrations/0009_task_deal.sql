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
