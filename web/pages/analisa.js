import { rpc } from '../core/api.js';
import { main } from '../core/dom.js';
import { esc, fmt } from '../domain/format.js';
import { CHECKS, salesAdvice, findingSheets, dataSheets, ago } from '../domain/analysis.js';
import { download, downloadCsv, downloadBook } from '../components/download.js';
import { page } from '../components/page.js';
import { popup } from '../components/popup.js';

const RESEARCH = 'Riset daya beli dan tren pasar untuk produk kami, lalu beri saran penjualan (skill wirely-penjualan)';

async function load() {
  const today = new Date().toLocaleDateString('en-CA');
  const [items, quotes, orders, tasks, moves, warehouses] = await Promise.all([rpc('items.list'), rpc('quote.list'), rpc('po.list').catch(() => []),
    rpc('task.list').catch(() => []), rpc('log.movements', { since: ago(today, 90), limit: 5000 }), rpc('master.list', { entity: 'warehouses' })]);
  return { items, quotes, orders, tasks, moves, today, warehouses: warehouses.map(w => w.code) };
}

// tabel kecil untuk hasil; paling banyak 100 baris di layar, semuanya ada di file unduhan
const table = rows => {
  if (!rows.length) return '<p class="empty">Tidak ada temuan.</p>';
  const cols = Object.keys(rows[0]);
  return `<div class="scroll"><table><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 100).map(r =>
    `<tr>${cols.map(c => `<td class="${typeof r[c] === 'number' ? 'num' : ''}">${esc(typeof r[c] === 'number' ? fmt(r[c]) : r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${rows.length > 100 ? `<p class="empty">${rows.length - 100} baris lagi ada di file unduhan.</p>` : ''}`;
};

export async function analisa() {
  const data = await load();
  const found = CHECKS.map(c => ({ ...c, rows: c.run(data) }));
  const advice = salesAdvice(data);
  const everything = () => downloadBook(`wirely-analisa-${data.today}`, findingSheets(data));
  const allData = () => downloadBook(`wirely-data-${data.today}`, dataSheets(data));
  const body = page('Analisa', [['Semua temuan ke Excel', everything, true], ['Excel semua data', allData]]);
  body.innerHTML = `<p class="lead">Klik satu rumus untuk melihat barang, quotation, atau tugas yang bermasalah.</p>
    <div class="checks">${found.map(f => `<button type="button" class="check ${f.rows.length ? 'found' : ''}" data-check="${f.id}" aria-pressed="false"><b>${f.rows.length}</b><span>${esc(f.title)}</span></button>`).join('')}</div>
    <section class="card" id="result" hidden></section>
    <section class="card"><h2>Saran penjualan</h2>${advice.actions.length ? `<ul class="advice">${advice.actions.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="empty">Belum cukup data penjualan.</p>'}
      <p class="lead">Daya beli pasar tidak diambil dari halaman ini. Di Claude Code atau claude.ai, minta:</p>
      <p class="ask"><code>${esc(RESEARCH)}</code><button type="button" data-ask>Salin</button></p></section>
    <div class="split"><section class="card"><h2>Penjualan 6 bulan</h2>${table(advice.months)}</section><section class="card"><h2>Customer teratas</h2>${table(advice.customers)}</section></div>
    <section class="card"><h2>Barang paling laku (90 hari)</h2>${table(advice.top)}</section>`;
  const result = body.querySelector('#result');
  let open;
  main.onclick = e => {
    const ask = e.target.closest('[data-ask]');
    if (ask) return navigator.clipboard.writeText(RESEARCH).then(() => { ask.textContent = 'Tersalin'; }, () => popup('Salin manual teksnya.'));
    const out = e.target.closest('[data-out]');
    if (out) return (out.dataset.out === 'csv' ? downloadCsv : download)(`wirely-${open.id}-${data.today}`, open.rows);
    const card = e.target.closest('[data-check]');
    if (!card) return;
    open = found.find(f => f.id === card.dataset.check);
    for (const b of body.querySelectorAll('[data-check]')) b.setAttribute('aria-pressed', b === card);
    result.hidden = false;
    result.innerHTML = `<h2>${esc(open.title)}</h2><p class="lead">Rumus: <code>${esc(open.formula)}</code>. ${esc(open.tip)}</p>
      ${open.rows.length ? '<p class="bar"><button type="button" data-out="xlsx">Excel</button><button type="button" data-out="csv">CSV</button></p>' : ''}${table(open.rows)}`;
    result.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
}
