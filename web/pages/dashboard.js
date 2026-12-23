import { t } from '../i18n.js';
import { rpc } from '../core/api.js';
import { $, main } from '../core/dom.js';
import { esc, fmt, rp } from '../domain/format.js';
import { yearlySales, yearOptions } from '../domain/sales.js';
import { page } from '../components/page.js';
import { popup } from '../components/popup.js';
import { monthly, omsetChart } from '../components/chart.js';
import { showWarehouses } from '../components/warehouse-map.js';
import { projectBars } from '../components/project-bars.js';
import { setProjectFilter } from './proyek.js';
import { muatContoh } from './sample.js';

const LABELS = { draft: 'Draft', deal: 'Deal', hold: 'Hold', selesai: 'Selesai', batal: 'Cancel' };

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
  const { perStatus, piutang, omset, profit } = yearlySales(quotes, dashYear);
  const lihat = quotes.some(q => q.net_profit != null);

  const top = Math.max(1, ...perStatus.map(r => r.nilai));
  const aktif = perStatus.filter(r => r.status !== 'batal'); // cancel tidak ikut dijumlahkan
  const pipe = `<table class="pipe"><thead><tr><th>Status</th><th class="num">Jumlah quo</th><th class="num">Nilai</th>${lihat ? '<th class="num">Profit bersih</th>' : ''}<th></th></tr></thead>
    <tbody>${perStatus.map(r => `<tr><td class="${r.status}">${t(LABELS[r.status])}</td><td class="num">${fmt(r.jumlah)}</td><td class="num">${rp(r.nilai)}</td>${lihat ? `<td class="num">${rp(r.profit || 0)}</td>` : ''}<td><div class="track ${r.status}"><i style="width:${100 * r.nilai / top}%"></i></div></td></tr>`).join('')}</tbody>
    <tfoot><tr><th>Total tanpa cancel</th><th class="num">${fmt(aktif.reduce((t, r) => t + r.jumlah, 0))}</th><th class="num">${rp(aktif.reduce((t, r) => t + r.nilai, 0))}</th>${lihat ? `<th class="num">${rp(aktif.reduce((t, r) => t + (r.profit || 0), 0))}</th>` : ''}<th></th></tr></tfoot></table>`;

  const sum = (rows, f) => rows.reduce((t, r) => t + f(r), 0);
  const groupRow = (tag, name, rows) => {
    const habis = rows.filter(r => r.status === 'habis').length, tipis = rows.filter(r => r.status === 'menipis').length;
    const order = [habis && `${habis} ${t('habis')}`, tipis && `${tipis} ${t('menipis')}`].filter(Boolean).join(', ');
    return `<tr><${tag}>${esc(name)}</${tag}><${tag} class="num">${fmt(rows.length)}</${tag}><${tag} class="num">${fmt(sum(rows, r => Number(r.on_hand || 0)))}</${tag}>
      <${tag} class="num">${rp(sum(rows, r => Number(r.on_hand || 0) * Number(r.sell_price || 0)))}</${tag}><${tag} class="${habis ? 'habis' : tipis ? 'menipis' : 'aman'}">${order || t('Aman')}</${tag}></tr>`;
  };
  const groups = Object.entries(Object.groupBy(items, r => r.grp || 'Lainnya')).sort(([a], [b]) => a.localeCompare(b));
  const stok = `<table class="pipe"><thead><tr><th>Grup</th><th class="num">SKU</th><th class="num">Qty stok</th><th class="num">Nilai (harga jual)</th><th>Perlu order</th></tr></thead>
    <tbody>${groups.map(([g, rows]) => groupRow('td', g, rows)).join('')}</tbody><tfoot>${groupRow('th', 'Total', items)}</tfoot></table>`;

  body.innerHTML = `<div class="card hero"><div class="hero-head"><h2>Isi gudang</h2><p>Total nilai barang (harga jual) <b>${rp(items.reduce((t, r) => t + Number(r.on_hand || 0) * Number(r.sell_price || 0), 0))}</b>${d.sku_tanpa_harga ? ` <small>${d.sku_tanpa_harga} SKU tanpa harga belum terhitung</small>` : ''}</p></div><div id="gudang"></div></div>
    ${tasks.length ? `<div class="projects">${projectBars(tasks)}</div>` : ''}
    <div class="kpis">${card(`Omset ${dashYear} (deal + selesai)`, rp(omset), 'money')}${lihat ? card(`Profit bersih ${dashYear}`, rp(profit || 0), 'money') : ''}${card('Jumlah SKU', fmt(d.sku))}${card('Habis', d.habis, d.habis ? 'alert' : '')}${card('Menipis', d.menipis, d.menipis ? 'caution' : '')}${card('SKU tanpa harga', d.sku_tanpa_harga)}${card('Nilai stok (harga jual)', rp(d.nilai_stok_jual), 'money')}${d.nilai_stok_modal != null ? card('Nilai stok (modal)', rp(d.nilai_stok_modal), 'money') : ''}${card(`Piutang ${dashYear}`, rp(piutang), 'money')}</div>
    <div class="split">${box(`Quotation per status ${dashYear}`, pipe)}${box('Stok per grup', items.length ? stok : '<p class="empty">Belum ada barang.</p>')}</div>
    ${box(`Omset vs profit ${dashYear}`, '<div id="o"></div>')}`;
  showWarehouses($('#gudang'), whs, items);
  main.onclick = e => {
    const project = e.target.closest('.proj')?.dataset.project;
    if (project) { setProjectFilter(project); location.hash = '#/proyek'; }
  };
  omsetChart($('#o'), monthly(quotes, new Date(dashYear, 11, 1))); // Januari sampai Desember
}
