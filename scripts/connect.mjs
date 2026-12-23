#!/usr/bin/env node
// Sambungkan komputer ini ke Supabase: tanya, cek login, baru simpan ~/.wirely/config.json.
// Dijalankan pengguna di terminalnya sendiri, supaya password tidak pernah lewat chat.
import { readFile, writeFile, mkdir, chmod } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { HOME, supabase } from '../server/backend.mjs';
import { SECRETS, seal, unseal } from '../server/vault.mjs';

const file = path.join(HOME, 'config.json');
const old = await readFile(file, 'utf8').then(JSON.parse).catch(() => ({}));
// brankas tidak bisa dibuka (file disalin dari komputer lain): anggap belum ada, tanya ulang
for (const k of SECRETS) if (old[k]) try { old[k] = unseal(old[k]); } catch { delete old[k]; }
let muted = false;
const output = new Writable({ write: (chunk, _, done) => { if (!muted) process.stdout.write(chunk); done(); } });
const lines = createInterface({ input: process.stdin, output, terminal: !!process.stdin.isTTY })[Symbol.asyncIterator]();
// Enter saja = pakai nilai lama
async function ask(label, { hidden = false, was = '' } = {}) {
  process.stdout.write(`${label}${was ? ` [Enter: ${hidden ? 'yang lama' : was}]` : ''}: `);
  muted = hidden;
  const { value = '' } = await lines.next();
  if (hidden) process.stdout.write('\n');
  muted = false;
  return value.trim() || was;
}

try {
  console.log('Sambungkan Wirely ke Supabase. Laptop lain dengan akun yang sama: isi nilai yang sama.\n');
  const url = (await ask('Project URL (https://xxxx.supabase.co)', { was: old.url })).replace(/\/+$/, '');
  if (!/^(https:\/\/|http:\/\/127\.0\.0\.1)/.test(url)) throw new Error('URL harus diawali https://');
  const anon_key = await ask('anon / publishable key (JANGAN service_role)', { was: old.anon_key });
  const email = await ask('Email akun', { was: old.email });
  const password = await ask('Password akun', { hidden: true, was: old.password });
  let db_url = await ask('Connection string (hanya komputer pemilik project; anggota: kosongkan)', { hidden: true, was: old.db_url });
  if (db_url.includes('[YOUR-PASSWORD]')) db_url = db_url.replace('[YOUR-PASSWORD]', encodeURIComponent(await ask('Password database', { hidden: true })));
  let db_ca = '';
  if (db_url) db_ca = (await ask('File sertifikat SSL (Database Settings → SSL → Download)', { was: old.db_ca })).replace(/^['"]|['"]$/g, '').replace(/^~(?=\/)/, homedir());
  if (!url || !anon_key || !email || !password) throw new Error('URL, key, email, dan password wajib diisi.');
  const cfg = { url, anon_key, email, password, ...(db_url && { db_url, db_ca }) };
  console.log('Memeriksa…');
  await supabase(cfg)('settings.get', {});
  await mkdir(HOME, { recursive: true, mode: 0o700 });
  const saved = { ...cfg };
  for (const k of SECRETS) if (saved[k]) saved[k] = seal(saved[k], `${HOME}:${k}`);
  const polos = SECRETS.filter(k => cfg[k] && saved[k] === cfg[k]);
  if (polos.length) console.log(`Perhatian: ${polos.join(' dan ')} TIDAK masuk brankas sistem, jadi tersimpan apa adanya di file (hanya bisa dibaca akunmu).`);
  else console.log('Rahasia disimpan di brankas sistem, bukan di file.');
  await writeFile(file, JSON.stringify(saved, null, 2), { mode: 0o600 });
  await chmod(file, 0o600);
  console.log(`Tersambung. Disimpan di ${file}. Mulai sesi baru Claude / Codex.`);
  process.exit(0);
} catch (e) {
  console.error(`Belum tersambung: ${e.message}\nTidak ada yang disimpan.`);
  process.exit(1);
}
