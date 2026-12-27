// Bungkus skill HP menjadi data-saya/wirely-hp.zip untuk diunggah ke claude.ai (npm run hp).
// Hanya URL project dan email dari config yang diisikan; password dan kunci tidak ikut.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zip } from '../web/xlsx.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(path.join(root, f), 'utf8');

export function hpFiles(project = 'PROJECT_ID', email = 'EMAIL') {
  const fill = text => text.replaceAll('`PROJECT_ID`', `\`${project}\``).replaceAll("'PROJECT_ID'", `'${project}'`)
    .replaceAll('`EMAIL`', `\`${email}\``).replaceAll("'EMAIL'", `'${email.replaceAll("'", "''")}'`);
  return [
    ['wirely-hp/SKILL.md', fill(read('hp/wirely-hp/SKILL.md'))],
    ['wirely-hp/halaman.html', read('hp/halaman-contoh.html').replace("PROJECT = 'PROJECT_ID', EMAIL = 'EMAIL'", () => `PROJECT = ${JSON.stringify(project)}, EMAIL = ${JSON.stringify(email)}`)],
    ...['domain/plan.js', 'domain/symbols.js', 'domain/design.js', 'xlsx.js'].map(f => [`wirely-hp/denah/${f}`, read(`web/${f}`)]),
    ['wirely-hp/denah/package.json', '{"type":"module"}\n'],
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let config = {};
  try { config = JSON.parse(readFileSync(path.join(process.env.WIRELY_HOME || path.join(homedir(), '.voltcraft'), 'config.json'), 'utf8')); } catch { /* belum tersambung */ }
  const project = config.url?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1];
  const email = typeof config.email === 'string' && /^[^\s<>"'`]+@[^\s<>"'`]+$/.test(config.email) ? config.email : undefined;
  mkdirSync(path.join(root, 'data-saya'), { recursive: true });
  writeFileSync(path.join(root, 'data-saya', 'wirely-hp.zip'), zip(hpFiles(project, email)));
  console.log('Dibuat: data-saya/wirely-hp.zip. Unggah di claude.ai > Settings > Capabilities > Skills.');
  if (!project || !email) console.log('Belum tersambung ke Supabase: PROJECT_ID dan EMAIL di dalam zip masih harus diganti.');
}
