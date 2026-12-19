import { LOCALE } from '../i18n.js';
// Omset vs profit kotor per bulan, 12 bulan sampai bulan `now` (dashboard: satu tahun kalender). Dihitung dari daftar quotation yang deal atau selesai.
// Omset = subtotal setelah diskon (tanpa pajak). Profit = omset - HPP, hanya untuk quotation yang harga modalnya lengkap.
const COLOR = { omset: '#3987e5', profit: '#199e70' };

export function monthly(quotes, now = new Date()) {
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, date: d, omset: 0, profit: 0 };
  });
  // owner/admin menerima gross_profit; selama belum ada penjualan, garis profit tetap ditampilkan di nol
  let noCost = 0;
  const seeProfit = !quotes.length || quotes.some(q => q.gross_profit != null);
  for (const q of quotes) {
    const m = ['deal', 'selesai'].includes(q.status) && months.find(x => x.key === String(q.date).slice(0, 7));
    if (!m) continue;
    m.omset += Number(q.subtotal) - Number(q.discount);
    if (q.gross_profit == null) noCost++;
    else m.profit += Number(q.gross_profit);
  }
  return { months, noCost, seeProfit };
}

const rupiah = v => (v < 0 ? '-' : '') + 'Rp ' + Math.round(Math.abs(v)).toLocaleString('id-ID');
const short = v => {
  const [div, unit] = Math.abs(v) >= 1e9 ? [1e9, ' M'] : Math.abs(v) >= 1e6 ? [1e6, ' jt'] : Math.abs(v) >= 1e3 ? [1e3, ' rb'] : [1, ''];
  return (v / div).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + unit;
};
// batas sumbu yang bulat
const nice = v => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 4, 5, 10].map(n => n * p).find(n => n >= v); };

export function omsetChart(el, { months, noCost, seeProfit }) {
  const series = [['omset', 'Omset'], ...(seeProfit ? [['profit', 'Profit kotor']] : [])];
  const name = m => m.date.toLocaleDateString(LOCALE, { month: 'short' });
  const full = m => m.date.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' });
  const total = k => months.reduce((t, m) => t + m[k], 0);
  const empty = !months.some(m => m.omset || m.profit);
  el.innerHTML = `<div class="chart">
    <div class="legend">${series.map(([k, t]) => `<span><i style="background:${COLOR[k]}"></i>${t} <b>${rupiah(total(k))}</b></span>`).join('')}</div>
    <div class="plot" tabindex="0" role="img" aria-label="Grafik ${series.map(s => s[1].toLowerCase()).join(' dan ')} per bulan, ${full(months[0])} sampai ${full(months[11])}. Panah kiri dan kanan untuk membaca tiap bulan."></div>
    ${empty ? `<p class="empty">Belum ada quotation deal atau selesai di tahun ${months[11].date.getFullYear()}.</p>` : ''}
    ${noCost && seeProfit ? `<p class="note">${noCost} quotation tanpa harga modal lengkap tidak ikut dihitung di profit.</p>` : ''}
    <details><summary>Lihat angka</summary><table class="lines"><thead><tr><th>Bulan</th>${series.map(s => `<th class="num">${s[1]}</th>`).join('')}</tr></thead>
      <tbody>${months.map(m => `<tr><td>${full(m)}</td>${series.map(([k]) => `<td class="num">${rupiah(m[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></details></div>`;
  const plot = el.querySelector('.plot');
  let at = null;
  const draw = () => {
    const W = Math.max(320, plot.clientWidth), H = 260, L = 56, R = 16, T = 10, B = 28;
    const values = months.flatMap(m => series.map(([k]) => m[k]));
    const hi = nice(Math.max(1e6, ...values)), lo = Math.min(0, ...values) < 0 ? -nice(-Math.min(...values)) : 0;
    const x = i => L + i * (W - L - R) / 11, y = v => T + (hi - v) * (H - T - B) / (hi - lo);
    const ticks = Array.from({ length: 5 }, (_, i) => lo + i * (hi - lo) / 4);
    const step = W < 520 ? 2 : 1;
    plot.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">
      ${ticks.map(v => `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`).join('')}
      ${months.map((m, i) => i % step === (11 % step) ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${name(m)}${i === 0 || m.date.getMonth() === 0 ? ' ' + String(m.date.getFullYear()).slice(2) : ''}</text>` : '').join('')}
      ${at == null ? '' : `<line class="cross" x1="${x(at)}" x2="${x(at)}" y1="${T}" y2="${H - B}"/>`}
      ${series.map(([k]) => `<polyline fill="none" stroke="${COLOR[k]}" stroke-width="2" stroke-linejoin="round" points="${months.map((m, i) => `${x(i)},${y(m[k])}`).join(' ')}"/>
        ${months.map((m, i) => i === 11 || i === at ? `<circle cx="${x(i)}" cy="${y(m[k])}" r="4.5" fill="${COLOR[k]}" class="dot"/>` : '').join('')}`).join('')}
    </svg>${at == null ? '' : `<div class="tip" style="left:${x(at)}px" data-side="${at > 6 ? 'kiri' : 'kanan'}"><b>${full(months[at])}</b>${series.map(([k, t]) => `<span><i style="background:${COLOR[k]}"></i>${t}<em>${rupiah(months[at][k])}</em></span>`).join('')}</div>`}`;
  };
  const point = i => { if (i !== at) { at = i; draw(); } };
  plot.onpointermove = e => {
    const r = plot.getBoundingClientRect();
    point(Math.min(11, Math.max(0, Math.round((e.clientX - r.left - 56) / ((r.width - 72) / 11)))));
  };
  plot.onpointerleave = plot.onblur = () => point(null);
  plot.onfocus = () => point(at ?? 11);
  plot.onkeydown = e => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); point(Math.min(11, Math.max(0, (at ?? 11) + d))); }
  };
  new ResizeObserver(draw).observe(plot);
  draw();
}
