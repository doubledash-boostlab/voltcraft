import { rpc } from '../core/api.js';
import { esc } from '../domain/format.js';
import { ask } from '../components/form.js';
import { page } from '../components/page.js';
import { lang, setLang } from '../i18n.js';

export async function pengaturan() {
  const s = await rpc('settings.get');
  const body = page('Pengaturan', [['Ubah', () => ask('Pengaturan quotation', [{ k: 'company', label: 'Nama perusahaan', value: s.company, req: true, wide: true }, { k: 'address', value: s.address }, { k: 'phone', value: s.phone }, { k: 'tax_pct', label: 'Pajak (%)', rule: 'money pct keep', mode: 'decimal', value: s.tax_pct }, { k: 'terms', label: 'Syarat', area: true, value: s.terms }], async data => { await rpc('settings.save', { data }); pengaturan(); }), true]]);
  body.innerHTML = `<div class="card">${Object.entries(s).map(([k, v]) => `<p><small>${esc(k)}</small><br>${esc(v) || '–'}</p>`).join('')}</div>`
    + `<div class="card lang-card"><p><small>Bahasa / Language</small></p><div class="lang" role="group" aria-label="Bahasa / Language">${[['id', 'Indonesia'], ['en', 'English']].map(([k, name]) => `<button type="button" data-lang="${k}" aria-pressed="${k === lang}">${name}</button>`).join('')}</div></div>`;
  for (const b of body.querySelectorAll('[data-lang]')) b.onclick = () => b.dataset.lang !== lang && setLang(b.dataset.lang);
}
