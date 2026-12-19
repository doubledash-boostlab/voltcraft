// Dua mode, satu antarmuka: rpc(action, params).
// - Supabase: ~/.voltcraft/config.json berisi {url, anon_key, email, password}
// - Lokal (tanpa config): database Postgres di komputer (PGlite), untuk coba-coba.
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { startWeb, sign } from './web.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const HOME = process.env.VOLTCRAFT_HOME || path.join(homedir(), '.voltcraft');
export const PORT = Number(process.env.VOLTCRAFT_PORT || 4173);
const PGLITE = '@electric-sql/pglite@0.6.3';

async function config() {
  try { return JSON.parse(await readFile(path.join(HOME, 'config.json'), 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return null; throw new Error('config.json rusak: ' + e.message); }
}

function supabase(cfg) {
  let token;
  const call = async (url, body, auth) => {
    const res = await fetch(cfg.url.replace(/\/$/, '') + url, {
      method: 'POST', body: JSON.stringify(body),
      headers: { apikey: cfg.anon_key, 'content-type': 'application/json', ...(auth && { authorization: 'Bearer ' + auth }) },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(json.message || json.error_description || json.msg || res.statusText), { status: res.status });
    return json;
  };
  const login = async () => (token = (await call('/auth/v1/token?grant_type=password', { email: cfg.email, password: cfg.password })).access_token);
  return async (action, p) => {
    if (!token) await login();
    try { return await call('/rest/v1/rpc/rc', { action, p }, token); }
    catch (e) { if (e.status !== 401) throw e; await login(); return call('/rest/v1/rpc/rc', { action, p }, token); }
  };
}

async function loadPGlite() {
  const deps = path.join(HOME, 'deps');
  const entry = path.join(deps, 'node_modules', '@electric-sql', 'pglite', 'dist', 'index.js');
  if (!existsSync(entry)) {
    process.stderr.write(`[voltcraft] memasang ${PGLITE} ke ${deps} (sekali saja)\n`);
    // Lewat shell: di Windows npm adalah npm.cmd, yang ditolak Node bila dijalankan langsung (EINVAL).
    // Folder tujuan dikirim sebagai cwd, bukan di perintah, supaya spasi di path tidak masalah.
    await mkdir(deps, { recursive: true });
    execSync(`npm install --prefix . --no-audit --no-fund ${PGLITE}`, { cwd: deps, stdio: ['ignore', 'ignore', 'inherit'] });
  }
  return (await import(pathToFileURL(entry).href)).PGlite;
}

export async function localDb(dir) {
  const PGlite = await loadPGlite();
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

async function webToken() {
  await mkdir(HOME, { recursive: true, mode: 0o700 });
  const file = path.join(HOME, 'web-token');
  await writeFile(file, randomBytes(24).toString('hex'), { flag: 'wx', mode: 0o600 }).catch(e => { if (e.code !== 'EEXIST') throw e; });
  return (await readFile(file, 'utf8')).trim();
}

async function forward(action, p) {
  const token = await webToken();
  // pastikan pemegang port benar milik kita sebelum mengirim data atau token
  const nonce = randomBytes(16).toString('hex');
  const who = await (await fetch(`http://127.0.0.1:${PORT}/who?n=${nonce}`)).json().catch(() => ({}));
  if (who.proof !== sign(token, 'who', nonce)) throw new Error(`Port ${PORT} dipakai program lain. Set VOLTCRAFT_PORT.`);
  const body = JSON.stringify({ action, p }), ts = String(Date.now());
  const res = await fetch(`http://127.0.0.1:${PORT}/rpc`, {
    method: 'POST', body,
    headers: { 'content-type': 'application/json', 'x-voltcraft': '1', 'x-voltcraft-time': ts, 'x-voltcraft-sign': sign(token, 'rpc', ts + body) },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error);
  return json.data;
}

// Database lokal hanya boleh dibuka satu proses. Proses yang dapat port jadi pemilik,
// sesi lain meneruskan permintaan ke pemilik.
let ready;
export function backend() {
  return ready ??= (async () => {
    const cfg = await config();
    let rpc;
    let resolveRpc;
    const owned = new Promise(r => (resolveRpc = r));
    const token = await webToken();
    const server = await startWeb(PORT, async (a, p) => (await owned)(a, p), token);
    if (cfg) rpc = supabase(cfg);
    else if (server) rpc = (await localDb(path.join(HOME, 'db'))).rpc;
    if (rpc) resolveRpc(rpc);
    else { ready = undefined; rpc = forward; } // coba lagi nanti, pemilik bisa saja sudah tutup
    return { rpc, mode: cfg ? 'supabase' : 'lokal', url: `http://127.0.0.1:${PORT}/?k=${token}` };
  })().catch(e => { ready = undefined; throw e; });
}
