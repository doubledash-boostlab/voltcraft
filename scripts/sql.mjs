// Menyusun supabase/setup.sql dari supabase/migrations/. Jalankan: npm run sql
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../supabase/', import.meta.url);
// Tanda bahwa file lama sudah pernah dijalankan manual, sebelum ada setup.sql. File baru juga didaftarkan, untuk yang menjalankan isi migrations/ satu per satu.
const SUDAH_ADA = {
  '0015_avatar.sql': "exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'members' and column_name = 'avatar')",
  '0014_log_terkunci.sql': "exists (select 1 from pg_trigger where tgname = 'asli' and tgrelid = to_regclass('public.audit_log'))",
  '0013_halaman.sql': "exists (select 1 from pg_proc where proname = 'rc_core' and position('limit (p->>''limit'')::int' in prosrc) > 0)",
  '0012_keamanan.sql': "exists (select 1 from pg_proc where oid = to_regprocedure('public.rc_quote_number()') and not has_function_privilege('public', oid, 'execute'))",
  '0001_voltcraft.sql': "to_regclass('public.items') is not null",
  '0002_tugas.sql': "to_regclass('public.tasks') is not null",
  '0003_inventory.sql': "to_regclass('public.purchase_orders') is not null",
  '0004_log_rentang.sql': "to_regprocedure('public.rc_inventory(text,jsonb)') is not null",
  '0005_kode_gudang.sql': "exists (select 1 from pg_constraint where conname = 'kode_gudang_hanya_huruf_angka')",
  '0006_grup_brand.sql': "to_regclass('public.item_groups') is not null",
  '0011_nomor_quotation.sql': "to_regprocedure('public.rc_quote_number()') is not null",
  '0010_revisi_aman.sql': "to_regprocedure('public.rc_hold(text,jsonb)') is not null",
  '0009_task_deal.sql': "to_regprocedure('public.rc_deal_task()') is not null",
  '0008_hold_proyek.sql': "exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'quotations' and column_name = 'hold_from')",
  '0007_fee_quotation.sql': "exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'quotations' and column_name = 'fee_design')",
};

export async function buildSetup() {
  const steps = [];
  for (const name of (await readdir(new URL('migrations/', ROOT))).filter(f => f.endsWith('.sql')).sort()) {
    const sql = (await readFile(new URL('migrations/' + name, ROOT), 'utf8')).replace(/\r\n/g, '\n').trim();
    if (sql.includes('$rcmig$')) throw new Error(name + ' tidak boleh memuat $rcmig$');
    const old = SUDAH_ADA[name] ? `
    if ${SUDAH_ADA[name]} then
      insert into rc_migrations values ('${name}');
    else` : '';
    steps.push(`  if not exists (select 1 from rc_migrations where name = '${name}') then${old}
    execute $rcmig$
${sql}
$rcmig$;${old ? `
      insert into rc_migrations values ('${name}');
    end if;` : `
    insert into rc_migrations values ('${name}');`}
    raise notice 'dipasang: ${name}';
  end if;`);
  }
  return `-- Wirely: install baru DAN update. Tempel seluruh file ini di Supabase SQL Editor, lalu Run.
-- Aman dijalankan berulang: hanya bagian yang belum terpasang yang dijalankan, data tidak dihapus.
-- Gagal di tengah = tidak ada yang berubah.
-- File ini dibuat otomatis (npm run sql). Jangan diedit; ubah lewat supabase/migrations/.

create table if not exists rc_migrations (name text primary key);
alter table rc_migrations enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on rc_migrations from anon, authenticated;
  end if;
end $$;

do $setup$ begin
${steps.join('\n\n')}
end $setup$;

notify pgrst, 'reload schema';

-- Hanya untuk install baru: daftarkan diri sebagai owner. Ganti email dan nama, hapus tanda "--", jalankan.
-- insert into members (email, name, role) values ('email@kamu.com', 'Nama Kamu', 'owner');

select name as terpasang from rc_migrations order by name;
`;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  await writeFile(new URL('setup.sql', ROOT), await buildSetup());
  console.log('supabase/setup.sql dibuat');
}
