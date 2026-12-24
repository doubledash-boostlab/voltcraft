import { rpc } from '../core/api.js';
import { esc } from '../domain/format.js';
import { ask } from '../components/form.js';
import { page } from '../components/page.js';
import { icon } from '../components/icon.js';
import { lang, setLang } from '../i18n.js';

export async function pengaturan() {
  const s = await rpc('settings.get');
  const body = page('Pengaturan', [['Ubah', () => ask('Pengaturan quotation', [{ k: 'company', label: 'Nama perusahaan', value: s.company, req: true, wide: true }, { k: 'address', label: 'Alamat', value: s.address }, { k: 'phone', label: 'Telepon', value: s.phone }, { k: 'tax_pct', label: 'Pajak (%)', rule: 'money pct keep', mode: 'decimal', value: s.tax_pct }, { k: 'terms', label: 'Syarat', area: true, value: s.terms }], async data => { await rpc('settings.save', { data }); pengaturan(); }), true]]);
  const LABELS = { company: 'Nama perusahaan', address: 'Alamat', phone: 'Telepon', tax_pct: 'Pajak (%)', terms: 'Syarat' };
  const theme = localStorage.getItem('vc_theme') || 'dark';
  const picker = (title, attr, current, options) => `<div class="card lang-card"><p><small>${title}</small></p><div class="lang" role="group" aria-label="${title}">${options.map(([k, name, glyph]) => `<button type="button" data-${attr}="${k}" aria-pressed="${k === current}">${glyph ? icon(glyph) : ''}${name}</button>`).join('')}</div></div>`;
  body.innerHTML = `<div class="card">${Object.keys(LABELS).filter(k => k in s).map(k => `<p><small>${LABELS[k]}</small><br>${esc(s[k]) || '–'}</p>`).join('')}</div>`
    + '<div class="prefs">'
    + picker('Tema', 'theme', theme, [['light', 'Terang', 'sun'], ['dark', 'Gelap', 'moon'], ['system', 'Ikuti sistem', 'monitor']])
    + picker('Bahasa / Language', 'lang', lang, [['id', 'Indonesia'], ['en', 'English']]) + '</div>';
  for (const b of body.querySelectorAll('[data-lang]')) b.onclick = () => b.dataset.lang !== lang && setLang(b.dataset.lang);
  for (const b of body.querySelectorAll('[data-theme]')) b.onclick = () => {
    localStorage.setItem('vc_theme', b.dataset.theme);
    window.applyTheme();
    for (const other of body.querySelectorAll('[data-theme]')) other.setAttribute('aria-pressed', other === b);
  };
}
