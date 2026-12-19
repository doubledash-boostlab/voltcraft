import { rpc } from '../core/api.js';
import { $, main } from '../core/dom.js';
import { esc, fmt, rp } from '../domain/format.js';
import { yearlySales, yearOptions } from '../domain/sales.js';
import { page } from '../components/page.js';
import { popup } from '../components/popup.js';
import { monthly, omsetChart } from '../components/chart.js';
import { gudangSvg } from '../components/warehouse-map.js';
import { projectBars } from '../components/project-bars.js';
import { setProjectFilter } from './proyek.js';
import { muatContoh } from './sample.js';

const COLORS = { draft: '#8a94a8', disetujui: 'var(--c3)', terkirim: 'var(--c1)', deal: 'var(--c5)', selesai: 'var(--c4)', hold: 'var(--c2)' };

let dashYear = new Date().getFullYear(); // tahun yang sedang dilihat di dashboard
export async function dashboard() {
  const [d, items, whs, quotes] = await Promise.all([rpc('dashboard'), rpc('items.list'), rpc('master.list', { entity: 'warehouses' }), rpc('quote.list')]);
  const tasks = await rpc('task.list').catch(() => []); // database lama tanpa migrasi 0002
  const card = (t, v, cls = '') => `<div class="card kpi ${cls}"><small>${t}</small><b>${v}</b></div>`;
  const box = (title, html) => `<section class="card"><h2>${title}</h2>${html}</section>`;
  const body = page('Dashboard', d.sku ? [] : [['Muat data contoh (bisa dicoba)', muatContoh, true]]);

  // penjualan dan piutang disaring per tahun (tanggal quotation); stok selalu kondisi saat ini
  const now = new Date().getFullYear();
  const select = document.createElement('label');
  select.className = 'yearpick';
  select.innerHTML = `Tahun <select>${yearOptions(quotes, now).map(y => `<option ${y === dashYear ? 'selected' : ''}>${y}</option>`).join('')}</select>`;
  select.querySelector('select').onchange = e => { dashYear = Number(e.target.value); dashboard().catch(err => popup(err.message, { title: 'Gagal' })); };
  $('#act').prepend(select);
  const { perStatus, piutang } = yearlySales(quotes, dashYear);

  const top = Math.max(1, ...perStatus.map(r => r.nilai));
  const pipe = perStatus.map(r => {
    const st = r.status, color = COLORS[st];
    return `<div class="pipe"><span>${st}</span><div class="track"><i style="width:${100 * r.nilai / top}%;background:${color}"></i></div><span>${r.jumlah} quo<br>${rp(r.nilai)}</span></div>`;
  }).join('');

  const groups = Object.entries(Object.groupBy(items, r => r.grp || 'Lainnya')).sort((a, b) => b[1].length - a[1].length).slice(0, 4);
  const rings = groups.map(([g, rows], i) => {
    const ok = rows.filter(r => r.status === 'aman').length, pct = Math.round(100 * ok / rows.length);
    return `<div class="ring"><i style="background:conic-gradient(var(--c${i + 1}) ${pct}%, var(--muted-bg) 0)">${pct}%</i><small>${esc(g)}<br>${ok} dari ${rows.length} aman</small></div>`;
  }).join('');

  body.innerHTML = `<div class="card hero"><div class="hero-head"><h2>Isi gudang</h2><p>Total nilai barang (harga jual) <b>${rp(items.reduce((t, r) => t + Number(r.on_hand || 0) * Number(r.sell_price || 0), 0))}</b>${d.sku_tanpa_harga ? ` <small>${d.sku_tanpa_harga} SKU tanpa harga belum terhitung</small>` : ''}</p></div>${gudangSvg(whs, items)}</div>
    ${tasks.length ? `<div class="projects">${projectBars(tasks)}</div>` : ''}
    <div class="kpis">${card('Jumlah SKU', fmt(d.sku))}${card('Habis', d.habis, d.habis ? 'alert' : '')}${card('Menipis', d.menipis, d.menipis ? 'caution' : '')}${card('SKU tanpa harga', d.sku_tanpa_harga)}${card('Nilai stok (harga jual)', rp(d.nilai_stok_jual), 'money')}${d.nilai_stok_modal != null ? card('Nilai stok (modal)', rp(d.nilai_stok_modal), 'money') : ''}${card(`Piutang ${dashYear}`, rp(piutang), 'money')}</div>
    <div class="split">${box(`Quotation per status ${dashYear}`, pipe)}${box('Kesehatan stok per grup', rings ? `<div class="rings">${rings}</div>` : '<p class="empty">Belum ada barang.</p>')}</div>
    ${box(`Omset vs profit ${dashYear}`, '<div id="o"></div>')}`;
  main.onclick = e => {
    const project = e.target.closest('.proj')?.dataset.project;
    if (project) { setProjectFilter(project); location.hash = '#/proyek'; }
  };
  omsetChart($('#o'), monthly(quotes, new Date(dashYear, 11, 1))); // Januari sampai Desember
}
