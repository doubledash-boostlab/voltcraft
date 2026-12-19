-- Papan tugas proyek. rc() lama menjadi rc_core(); rc() baru menangani task.* lalu meneruskan sisanya.
create table tasks (
  id bigserial primary key, project text not null check (project <> ''), title text not null check (title <> ''),
  status text not null default 'todo' check (status in ('todo','doing','review','done')),
  checklist jsonb not null default '[]' check (jsonb_typeof(checklist) = 'array'),
  assignee text, due date, tags text, note text,
  updated_by text, updated_at timestamptz not null default now());
create trigger audit after insert or update or delete on tasks for each row execute function rc_audit();

alter function rc(text, jsonb) rename to rc_core;

create function rc(action text, p jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = public as $$
declare me members; t tasks;
begin
  if action not like 'task.%' then return rc_core(action, p); end if;
  perform set_config('rc.via', coalesce(p->>'_via', 'web'), true);
  select * into me from members where lower(email) = lower(rc_email()) and active;
  if me.email is null then raise exception 'Akun % belum terdaftar di Team.', coalesce(rc_email(), '(belum login)'); end if;

  if action = 'task.list' then
    return (select coalesce(jsonb_agg(to_jsonb(x) order by x.due nulls last, x.id), '[]') from tasks x
      where coalesce(p->>'project', '') = '' or lower(x.project) = lower(p->>'project'));
  end if;
  perform rc_need(me.role, 'gudang,sales,designer');
  if p->>'id' is not null then
    select * into t from tasks where id = (p->>'id')::bigint for update;
    if t.id is null then raise exception 'Tugas % tidak ditemukan.', p->>'id'; end if;
  end if;

  if action = 'task.delete' then
    delete from tasks where id = t.id;
    return jsonb_build_object('id', t.id);
  elsif action <> 'task.save' then raise exception 'Aksi tidak dikenal: %', action;
  end if;

  -- hanya kolom yang dikirim yang berubah
  if p ? 'project' then t.project := trim(p->>'project'); end if;
  if p ? 'title' then t.title := trim(p->>'title'); end if;
  if p ? 'status' then t.status := p->>'status'; end if;
  if p ? 'checklist' then t.checklist := p->'checklist'; end if;
  if p ? 'assignee' then t.assignee := nullif(p->>'assignee', ''); end if;
  if p ? 'due' then t.due := nullif(p->>'due', '')::date; end if;
  if p ? 'tags' then t.tags := nullif(p->>'tags', ''); end if;
  if p ? 'note' then t.note := nullif(p->>'note', ''); end if;
  if coalesce(t.project, '') = '' or coalesce(t.title, '') = '' then raise exception 'Proyek dan judul tugas wajib diisi.'; end if;

  if t.id is null then
    insert into tasks (project, title, status, checklist, assignee, due, tags, note, updated_by)
    values (t.project, t.title, coalesce(t.status, 'todo'), coalesce(t.checklist, '[]'), t.assignee, t.due, t.tags, t.note, me.email)
    returning * into t;
  else
    update tasks set project = t.project, title = t.title, status = t.status, checklist = t.checklist,
      assignee = t.assignee, due = t.due, tags = t.tags, note = t.note, updated_by = me.email, updated_at = now()
    where id = t.id returning * into t;
  end if;
  return to_jsonb(t);
end $$;

alter table tasks enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on tasks, tasks_id_seq from anon, authenticated;
    revoke execute on function rc_core(text, jsonb), rc(text, jsonb) from public, anon, authenticated;
    grant execute on function rc(text, jsonb) to authenticated;
  end if;
end $$;
