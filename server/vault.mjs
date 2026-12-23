// Rahasia di config.json disimpan di brankas sistem operasi: Keychain (macOS), DPAPI (Windows), secret-tool (Linux).
// Isi file hanya penunjuk "vault:...". Rahasia dikirim lewat stdin, tidak pernah lewat argumen perintah.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import path from 'node:path';

export const SECRETS = ['password', 'db_url'];
// lokasi lengkap dan cwd tetap: program bernama sama di folder proyek atau di PATH tidak boleh menerima rahasia
const SECURITY = '/usr/bin/security', SECRET_TOOL = '/usr/bin/secret-tool';
const POWERSHELL = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
// PSModulePath warisan PowerShell 7 membuat Windows PowerShell gagal memuat modul enkripsinya
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toLowerCase() !== 'psmodulepath'));
const run = (cmd, args, input) => {
  const r = spawnSync(cmd, args, { input, encoding: 'utf8', cwd: homedir(), env });
  if (r.status !== 0 && process.env.WIRELY_VAULT_DEBUG) process.stderr.write(`[wirely] brankas: ${r.error?.message || r.stderr}\n`);
  return r.status === 0 ? r.stdout.trim() : null;
};
const powershell = (script, input) => run(POWERSHELL, ['-NoProfile', '-NonInteractive', '-Command', script], input);
const b64 = v => Buffer.from(v, 'utf8').toString('base64');
const text = v => Buffer.from(v, 'base64').toString('utf8');

const VAULTS = {
  keychain: {
    put(id, v) { run(SECURITY, ['-i'], `add-generic-password -U -s wirely -a ${id} -w ${b64(v)}\n`); return this.get(id) === v ? id : null; },
    get(id) { const out = run(SECURITY, ['find-generic-password', '-s', 'wirely', '-a', id, '-w']); return out === null ? null : text(out); },
  },
  dpapi: {
    // blob DPAPI hanya bisa dibuka akun Windows yang sama; diperiksa bisa dibuka lagi sebelum dipakai
    put(_, v) {
      const blob = powershell("$ErrorActionPreference='Stop'; ConvertTo-SecureString ([Console]::In.ReadToEnd().Trim()) -AsPlainText -Force | ConvertFrom-SecureString", b64(v))?.replace(/\s/g, '');
      return blob && this.get(blob) === v ? blob : null;
    },
    get(blob) {
      const out = powershell("$ErrorActionPreference='Stop'; $s = ConvertTo-SecureString ([Console]::In.ReadToEnd().Trim()); [Net.NetworkCredential]::new('', $s).Password", blob);
      return out ? text(out) : null;
    },
  },
  'secret-tool': {
    put(id, v) { run(SECRET_TOOL, ['store', '--label=wirely', 'service', 'wirely', 'account', id], b64(v)); return this.get(id) === v ? id : null; },
    get(id) { const out = run(SECRET_TOOL, ['lookup', 'service', 'wirely', 'account', id]); return out ? text(out) : null; },
  },
};
const kind = { darwin: 'keychain', win32: 'dpapi' }[process.platform] || 'secret-tool';

// gagal menyimpan (brankas tidak ada) atau dimatikan: nilai asli dikembalikan, pemanggil yang memberi tahu
export function seal(value, scope) {
  if (process.env.WIRELY_VAULT === 'off') return value;
  const ref = VAULTS[kind].put(createHash('sha256').update(scope).digest('hex').slice(0, 24), value);
  return ref ? `vault:${kind}:${ref}` : value;
}

export function unseal(value) {
  const m = /^vault:([a-z-]+):(.+)$/s.exec(value || '');
  if (!m) return value;
  const out = VAULTS[m[1]]?.get(m[2]);
  if (out == null) throw new Error('Password tidak bisa dibuka dari brankas sistem. Jalankan "npm run connect" lagi di komputer ini.');
  return out;
}
