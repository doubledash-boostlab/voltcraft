// Membangun program Rust lalu menyalinnya ke bin/, tempat manifest plugin mencarinya.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';

const root = new URL('../', import.meta.url), name = process.platform === 'win32' ? 'wirely.exe' : 'wirely';
execFileSync('cargo', ['build', '--release', '--manifest-path', 'rust/Cargo.toml'], { cwd: root, stdio: 'inherit' });
mkdirSync(new URL('bin/', root), { recursive: true });
// hapus dulu: di macOS menimpa program yang sedang dipakai membuatnya ditolak sistem
rmSync(new URL('bin/' + name, root), { force: true });
copyFileSync(new URL('rust/target/release/' + name, root), new URL('bin/' + name, root));
console.log('Jadi: bin/' + name + '. Pasang: bin/' + name + ' setup');
