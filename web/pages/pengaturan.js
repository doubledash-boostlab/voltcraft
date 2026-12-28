import { rpc, cfg } from '../core/api.js';
import { avatar, avatarField } from '../components/avatars.js';
import { VERSION } from '../version.js';
import { esc } from '../domain/format.js';
import { ask } from '../components/form.js';
import { page } from '../components/page.js';
import { icon } from '../components/icon.js';
import { lang, setLang } from '../i18n.js';
import { theme, setTheme } from '../core/theme.js';
import { startTour } from '../components/tour.js';

const FIELDS = {
  company: { label: 'Nama perusahaan', glyph: 'gedung', req: true, wide: true },
  address: { label: 'Alamat', glyph: 'alamat' },
  phone: { label: 'Telepon', glyph: 'telepon' },
  tax_pct: { label: 'Pajak (%)', glyph: 'persen', rule: 'money pct keep', mode: 'decimal' },
  terms: { label: 'Syarat', glyph: 'quotation', area: true },
};
const THEMES = { light: 'Terang', dark: 'Gelap' }, LANGS = { id: 'Indonesia', en: 'English' };

// Daftar berkelompok seperti pengaturan di HP: kartu profil, lalu baris yang diketuk untuk mengubah.
export async function pengaturan() {
  const [s, me] = await Promise.all([rpc('settings.get'), rpc('me')]);
  const body = page('Pengaturan');
  const chevron = `<span class="go">${icon('chevron')}</span>`;
  const row = (attrs, glyph, label, value = '', tag = 'button') => `<${tag} ${tag === 'button' ? 'type="button" ' : ''}class="row" ${attrs}>${icon(glyph)}<b>${label}</b><span class="val">${value}</span>${chevron}</${tag}>`;
  const field = k => row(`data-field="${k}"`, FIELDS[k].glyph, FIELDS[k].label, esc(s[k] ?? '') || 'Belum diisi');
  const group = (title, rows) => `<section><h2>${title}</h2><div class="rows">${rows}</div></section>`;
  const info = (glyph, title, text) => `<div class="row info">${icon(glyph)}<div><b>${title}</b><small>${text}</small></div></div>`;
  // dua pilihan langsung di barisnya, tanpa dialog
  const pick = (glyph, label, attr, now, names) => `<div class="row">${icon(glyph)}<b>${label}</b><div class="seg" role="group" aria-label="${label}">${Object.entries(names).map(([k, n]) => `<button type="button" ${attr}="${k}" aria-pressed="${k === now}">${n}</button>`).join('')}</div></div>`;
  const name = me.name || me.email;
  body.innerHTML = `<div class="settings">
    <div class="rows profile"><div class="cover" aria-hidden="true"></div>${avatar(me.avatar, esc(name.slice(0, 1).toUpperCase()))}
      <div class="idn"><div><b>${esc(name)}${icon('centang')}</b><small>${esc(me.email)}</small><small class="role">${esc(me.role)}</small></div>
      ${me.role === 'owner' ? `<button type="button" class="edit">${icon('ubah')}Ubah profil</button>` : ''}</div></div>`
    + group('Perusahaan', field('company') + field('address') + field('phone'))
    + group('Quotation', field('tax_pct') + field('terms'))
    + group('Umum', row('href="#/team"', 'team', 'Team', '', 'a')
      + row('data-tour', 'aktivitas', 'Tutorial')
      + (cfg.mode === 'local' ? row('href="#/pasang"', 'gedung', 'Sambungan database', '', 'a') : '')
      + pick('bahasa', 'Bahasa', 'data-lang', lang, LANGS)
      + pick('tema', 'Mode terang / gelap', 'data-theme-pick', theme(), THEMES))
    + `<section><h2>Tentang</h2><div class="rows about">
      <header><b>Wirely</b><small>v${VERSION}</small><p>Aplikasi untuk mengelola stok, proyek smart home, dan quotation. Bisa dipakai lewat web ini atau lewat chat di Claude dan Codex.</p></header>
      ${info('stok', 'Stok dan gudang', 'Barang masuk, keluar, mutasi, stok opname, dan purchase order.')}
      ${info('denah', 'Proyek', 'Denah 2D dan 3D, quotation, dan papan tugas.')}
      ${info('aktivitas', 'Catatan lengkap', 'Setiap perubahan tercatat di log aktivitas.')}
      ${info('bantuan', 'Versi', VERSION)}
      ${info('team', 'Tim pengembang', 'Tim Dev Sinergia, 2026')}
      ${info('gedung', 'Sistem ERP perusahaan', 'ERPNext 14. Data Wirely disimpan terpisah di Supabase.')}
      <footer>Powered by <img src="tatan.png" alt="" width="24" height="27"><b>tatan</b></footer></div></section></div>`;

  body.querySelector('[data-tour]').onclick = startTour;
  for (const b of body.querySelectorAll('[data-lang]')) b.onclick = () => b.dataset.lang !== lang && setLang(b.dataset.lang);
  for (const b of body.querySelectorAll('[data-theme-pick]')) b.onclick = () => {
    setTheme(b.dataset.themePick);
    for (const x of body.querySelectorAll('[data-theme-pick]')) x.setAttribute('aria-pressed', x === b);
  };
  for (const b of body.querySelectorAll('[data-field]')) b.onclick = () => {
    const k = b.dataset.field, { glyph, ...f } = FIELDS[k];
    ask('Pengaturan quotation', [{ ...f, k, value: s[k] }], async data => { await rpc('settings.save', { data: { ...s, ...data } }); pengaturan(); });
  };
  const edit = body.querySelector('.edit');
  if (edit) edit.onclick = () => ask('Ubah profil', [{ k: 'name', value: me.name, req: true }, ...('avatar' in me ? [avatarField(me.avatar)] : [])],
    async data => { await rpc('master.save', { entity: 'members', data: { email: me.email, role: me.role, active: true, ...data, name: data.name ?? me.name } }); pengaturan(); });
}
