import { rpc } from '../core/api.js';
import { esc } from '../domain/format.js';
import { ask } from '../components/form.js';
import { page } from '../components/page.js';
import { icon } from '../components/icon.js';
import { lang, setLang } from '../i18n.js';

export async function pengaturan() {
  const s = await rpc('settings.get');
  const body = page('Pengaturan', [['Ubah pengaturan', () => ask('Pengaturan quotation', [{ k: 'company', label: 'Nama perusahaan', value: s.company, req: true, wide: true }, { k: 'address', value: s.address }, { k: 'phone', value: s.phone }, { k: 'tax_pct', label: 'Pajak (%)', rule: 'money pct keep', mode: 'decimal', value: s.tax_pct }, { k: 'terms', label: 'Syarat', area: true, value: s.terms }], async data => { await rpc('settings.save', { data }); pengaturan(); }), true]]);
  // satu baris per setelan: ikon, nama yang mudah dibaca, lalu isinya
  const row = (k, glyph, label) => `<li><i>${icon(glyph)}</i><div><small>${label}</small><p>${esc(s[k] ?? '') || '<span class="kosong">Belum diisi</span>'}</p></div></li>`;
  const card = (glyph, title, rows) => `<section class="card set"><h2>${icon(glyph)}${title}</h2><ul>${rows}</ul></section>`;
  body.innerHTML = `<div class="settings">`
    + card('gedung', 'Perusahaan', row('company', 'gedung', 'Nama perusahaan') + row('address', 'alamat', 'Alamat') + row('phone', 'telepon', 'Telepon'))
    + card('quotation', 'Quotation', row('tax_pct', 'persen', 'Pajak (%)') + row('terms', 'quotation', 'Syarat'))
    + `<section class="card set lang-card"><h2>${icon('bahasa')}Bahasa / Language</h2><div class="lang" role="group" aria-label="Bahasa / Language">${[['id', 'Indonesia'], ['en', 'English']].map(([k, name]) => `<button type="button" data-lang="${k}" aria-pressed="${k === lang}">${name}</button>`).join('')}</div></section></div>`;
  for (const b of body.querySelectorAll('[data-lang]')) b.onclick = () => b.dataset.lang !== lang && setLang(b.dataset.lang);
}
