// Database Postgres di memori (PGlite) berisi migrasi asli, dipakai tes sebagai pengganti Supabase.
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOME = process.env.WIRELY_TEST_DEPS || path.join(homedir(), '.cache', 'wirely-test');
const PGLITE = '@electric-sql/pglite@0.6.3';

// paket tambahan dipasang ke HOME/deps saat pertama dipakai
async function dependency(spec, file) {
  const deps = path.join(HOME, 'deps');
  const entry = path.join(deps, 'node_modules', ...file);
  if (!existsSync(entry)) {
    process.stderr.write(`[wirely] memasang ${spec} ke ${deps} (sekali saja)\n`);
    // Lewat shell: di Windows npm adalah npm.cmd, yang ditolak Node bila dijalankan langsung (EINVAL).
    // Folder tujuan dikirim sebagai cwd, bukan di perintah, supaya spasi di path tidak masalah.
    await mkdir(deps, { recursive: true });
    execSync(`npm install --prefix . --no-audit --no-fund ${spec}`, { cwd: deps, stdio: ['ignore', 'ignore', 'inherit'] });
  }
  return import(pathToFileURL(entry).href);
}

export async function localDb(dir) {
  const { PGlite } = await dependency(PGLITE, ['@electric-sql', 'pglite', 'dist', 'index.js']);
  if (dir) await mkdir(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.exec('create table if not exists rc_migrations (name text primary key)');
  const folder = path.join(ROOT, 'supabase', 'migrations');
  for (const name of (await readdir(folder)).filter(f => f.endsWith('.sql')).sort()) {
    if ((await db.query('select 1 from rc_migrations where name = $1', [name])).rows.length) continue;
    const sql = await readFile(path.join(folder, name), 'utf8');
    await db.transaction(async tx => { await tx.exec(sql); await tx.query('insert into rc_migrations values ($1)', [name]); });
  }
  await db.exec("insert into members (email, name, role) values ('lokal@demo', 'Pengguna Lokal', 'owner') on conflict do nothing");
  await db.exec("select set_config('rc.email', 'lokal@demo', false)");
  const rpc = async (action, p = {}) =>
    (await db.query('select rc($1, $2::jsonb) as r', [action, JSON.stringify(p)])).rows[0].r;
  return { db, rpc };
}
