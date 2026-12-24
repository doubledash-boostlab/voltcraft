import { esc, fmt, rp } from '../domain/format.js';
import { warehouseTotals } from '../domain/stock.js';

// Gudang digambar isometrik: satu gedung per gudang, tinggi mengikuti jumlah unit.
export function gudangSvg(whs, items) {
  const data = warehouseTotals(whs.slice(0, 5), items);
  const max = Math.max(1, ...data.map(d => d.unit)), W = Math.max(3, data.length) * 250 + 40;
  const left = (W - data.length * 250) / 2;
  const at = i => [left + 125 + i * 250, 228 + (i % 2) * 26];
  const roads = data.slice(1).map((_, i) => {
    const [x1, y1] = at(i), [x2, y2] = at(i + 1), mx = (x1 + x2) / 2;
    return `<path d="M${x1} ${y1 + 30}L${mx} ${(y1 + y2) / 2 + 68}L${x2} ${y2 + 30}" fill="none" stroke="var(--c${i % 2 ? 1 : 4})" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${mx}" cy="${(y1 + y2) / 2 + 68}" r="4" fill="var(--card)" stroke="var(--c${i % 2 ? 1 : 4})" stroke-width="2.5"/>`;
  }).join('');
  const blocks = data.map((d, i) => {
    const [cx, cy] = at(i), h = 26 + 74 * d.unit / max;
    const p = (x, y, z) => `${(cx + (x - y) * .866).toFixed(1)},${(cy + (x + y) * .5 - z).toFixed(1)}`;
    const face = (pts, fill) => `<polygon points="${pts.map(v => p(...v)).join(' ')}" style="fill:${fill}" stroke-opacity="1" stroke="var(--wh-edge)" stroke-width="1" stroke-linejoin="round"/>`;
    const roof = [-40, -15, 10, 35].map(x => `<path d="M${p(x, -40, h)}L${p(x, 40, h)}" stroke="var(--wh-edge)" fill="none"/>`).join('');
    const doors = [-48, -16, 16].map(x => face([[x, 40, 0], [x + 20, 40, 0], [x + 20, 40, 17], [x, 40, 17]], 'var(--wh-door)')).join('');
    const strip = face([[65, -30, h - 16], [65, 30, h - 16], [65, 30, h - 8], [65, -30, h - 8]], 'var(--wh-strip)');
    const ty = cy - 52 - h - 56;
    return `<g><title>${esc(d.name)}: ${fmt(d.unit)} unit, ${d.sku} SKU, ${rp(d.nilai)}</title><ellipse cx="${cx}" cy="${cy + 14}" rx="112" ry="40" fill="#9aa5bb" opacity=".07"/>
      ${face([[-65, 40, 0], [65, 40, 0], [65, 40, h], [-65, 40, h]], 'var(--wh-front)')}${face([[65, -40, 0], [65, 40, 0], [65, 40, h], [65, -40, h]], 'var(--wh-side)')}
      ${face([[-65, -40, h], [65, -40, h], [65, 40, h], [-65, 40, h]], 'var(--wh-roof)')}${roof}${doors}${strip}
      <rect x="${cx - 82}" y="${ty}" width="164" height="56" rx="10" fill="var(--muted-bg)" stroke="var(--line)"/>
      <text class="wname" x="${cx}" y="${ty + 17}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ink)">${esc(String(d.name || d.code).slice(0, 20))}</text>
      <text x="${cx}" y="${ty + 32}" text-anchor="middle" font-size="11" fill="var(--mut)">${fmt(d.unit)} unit, ${d.sku} SKU</text>
      <text x="${cx}" y="${ty + 48}" text-anchor="middle" font-size="12" font-weight="600" fill="var(--ok)">${rp(d.nilai)}</text></g>`;
  }).join('');
  const grid = Array.from({ length: 14 }, (_, i) => `<path d="M${i * 130 - 600} 0l600 346M${i * 130} 0l-600 346"/>`).join('');
  return `<svg viewBox="0 0 ${W} 330" role="img" aria-label="Isi tiap gudang"><g stroke="#9aa5bb" stroke-opacity=".07">${grid}</g>${roads}${blocks}</svg>`;
}
