//! supabase/setup.sql disusun dari supabase/migrations/. Perbarui: WRITE_SQL=1 cargo test setup_sql
use std::path::PathBuf;

/// Tanda bahwa file lama sudah pernah dijalankan manual, sebelum ada setup.sql.
const SUDAH_ADA: [(&str, &str); 15] = [
    ("0001_voltcraft.sql", "to_regclass('public.items') is not null"),
    ("0002_tugas.sql", "to_regclass('public.tasks') is not null"),
    ("0003_inventory.sql", "to_regclass('public.purchase_orders') is not null"),
    ("0004_log_rentang.sql", "to_regprocedure('public.rc_inventory(text,jsonb)') is not null"),
    ("0005_kode_gudang.sql", "exists (select 1 from pg_constraint where conname = 'kode_gudang_hanya_huruf_angka')"),
    ("0006_grup_brand.sql", "to_regclass('public.item_groups') is not null"),
    ("0007_fee_quotation.sql", "exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'quotations' and column_name = 'fee_design')"),
    ("0008_hold_proyek.sql", "exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'quotations' and column_name = 'hold_from')"),
    ("0009_task_deal.sql", "to_regprocedure('public.rc_deal_task()') is not null"),
    ("0010_revisi_aman.sql", "to_regprocedure('public.rc_hold(text,jsonb)') is not null"),
    ("0011_nomor_quotation.sql", "to_regprocedure('public.rc_quote_number()') is not null"),
    ("0012_keamanan.sql", "exists (select 1 from pg_proc where oid = to_regprocedure('public.rc_quote_number()') and not has_function_privilege('public', oid, 'execute'))"),
    ("0013_halaman.sql", "exists (select 1 from pg_proc where proname = 'rc_core' and position('limit (p->>''limit'')::int' in prosrc) > 0)"),
    ("0014_log_terkunci.sql", "exists (select 1 from pg_trigger where tgname = 'asli' and tgrelid = to_regclass('public.audit_log'))"),
    ("0015_avatar.sql", "exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'members' and column_name = 'avatar')"),
];

const HEAD: &str = r#"-- Wirely: install baru DAN update. Tempel seluruh file ini di Supabase SQL Editor, lalu Run.
-- Aman dijalankan berulang: hanya bagian yang belum terpasang yang dijalankan, data tidak dihapus.
-- Gagal di tengah = tidak ada yang berubah.
-- File ini dibuat otomatis (WRITE_SQL=1 cargo test setup_sql). Jangan diedit; ubah lewat supabase/migrations/.

create table if not exists rc_migrations (name text primary key);
alter table rc_migrations enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    revoke all on rc_migrations from anon, authenticated;
  end if;
end $$;

"#;
const TAIL: &str = r#"end $setup$;

notify pgrst, 'reload schema';

-- Hanya untuk install baru: daftarkan diri sebagai owner. Ganti email dan nama, hapus tanda "--", jalankan.
-- insert into members (email, name, role) values ('email@kamu.com', 'Nama Kamu', 'owner');

select name as terpasang from rc_migrations order by name;
"#;

fn root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../supabase")
}

fn build_setup() -> String {
    let mut names: Vec<String> = std::fs::read_dir(root().join("migrations")).expect("migrations").flatten()
        .map(|e| e.file_name().to_string_lossy().into_owned()).filter(|n| n.ends_with(".sql")).collect();
    names.sort();
    let steps: Vec<String> = names.iter().map(|name| {
        let sql = std::fs::read_to_string(root().join("migrations").join(name)).expect("migrasi").replace("\r\n", "\n");
        let sql = sql.trim();
        assert!(!sql.contains("$rcmig$"), "{name} tidak boleh memuat $rcmig$");
        let insert = format!("insert into rc_migrations values ('{name}');");
        let (old, end) = match SUDAH_ADA.iter().find(|s| s.0 == name) {
            Some((_, check)) => (format!("\n    if {check} then\n      {insert}\n    else"), format!("\n      {insert}\n    end if;")),
            None => (String::new(), format!("\n    {insert}")),
        };
        format!("  if not exists (select 1 from rc_migrations where name = '{name}') then{old}\n    execute $rcmig$\n{sql}\n$rcmig$;{end}\n    raise notice 'dipasang: {name}';\n  end if;")
    }).collect();
    format!("{HEAD}do $setup$ begin\n{}\n{TAIL}", steps.join("\n\n"))
}

#[test]
fn setup_sql_is_current() {
    let file = root().join("setup.sql");
    if std::env::var_os("WRITE_SQL").is_some() {
        std::fs::write(&file, build_setup()).expect("tulis setup.sql");
    }
    let saved = std::fs::read_to_string(file).expect("setup.sql").replace("\r\n", "\n");
    assert!(saved == build_setup(), "setup.sql basi: jalankan WRITE_SQL=1 cargo test setup_sql");
}
