// Gambar denah 2D jadi SVG tanpa peramban, untuk chat: `node plan.js denah.json [folder]`.
import { cleanDesign } from './design.js';
import { SYMBOLS, FURNITURE, WIRES } from './symbols.js';

// isi denah berasal dari chat: semua teks dilewatkan sini sebelum masuk SVG
const esc = v => String(v ?? '').replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
const n = v => Number(v) || 0;
const own = (o, k) => Object.hasOwn(o, k) ? o[k] : null;
const LISTS = ['rooms', 'openings', 'furniture', 'items', 'wires'];

export function floorsOf(design) {
  const data = cleanDesign(design);
  return [...new Set(LISTS.flatMap(k => (data[k] || []).map(o => o.floor || 1)))].sort((a, b) => a - b);
}

export function planSvg(design, floor = 1, title = 'Denah') {
  const data = cleanDesign(design);
  const [rooms, openings, furniture, items, wires] = LISTS.map(k => (data[k] || []).filter(o => (o.floor || 1) === floor));
  const xs = rooms.flatMap(r => [n(r.x), n(r.x) + n(r.w)]), ys = rooms.flatMap(r => [n(r.y), n(r.y) + n(r.h)]);
  const x = xs.length ? Math.min(...xs) : 0, y = ys.length ? Math.min(...ys) : 0;
  const w = xs.length ? Math.max(...xs) - x : 10, h = ys.length ? Math.max(...ys) - y : 8;
  const fs = Math.max(.16, w / 55), size = v => `${+n(v).toFixed(2)} m`;
  const used = [...new Set(items.map(i => own(SYMBOLS, i.symbol) ? i.symbol : 'downlight'))];
  const legend = [...used.map(k => [SYMBOLS[k].color, `${SYMBOLS[k].name}: ${items.filter(i => (own(SYMBOLS, i.symbol) ? i.symbol : 'downlight') === k).length}`]),
    ...Object.entries(WIRES).filter(([t]) => wires.some(o => o.type === t)).map(([, v]) => [v[1], v[0]])];
  const top = y - 1, left = x - .5, height = h + 1.8 + legend.length * fs * 1.8, width = Math.max(w + 1, 5);

  const body = [
    ...rooms.map(r => `<rect x="${n(r.x)}" y="${n(r.y)}" width="${n(r.w)}" height="${n(r.h)}" fill="#faf7f0" stroke="#2b2b2b" stroke-width=".12"/>`),
    ...furniture.map(f => {
      const [name, fw, fh] = own(FURNITURE, f.type) || FURNITURE.meja;
      return `<g transform="translate(${n(f.x)} ${n(f.y)}) rotate(${n(f.rot)})" fill="#efe6d6" stroke="#8a7a5c" stroke-width=".025"><rect x="${-fw / 2}" y="${-fh / 2}" width="${fw}" height="${fh}" rx=".06"/><text y="${fs * .3}" font-size="${fs * .7}" text-anchor="middle" fill="#666" stroke="none">${name}</text></g>`;
    }),
    ...openings.map(o => {
      const ow = n(o.w);
      const door = `<rect x="${-ow / 2}" y="-.1" width="${ow}" height=".2" fill="#fff" stroke="none"/><path d="M${-ow / 2} 0V${-ow}" fill="none"/><path d="M${-ow / 2} ${-ow}A${ow} ${ow} 0 0 1 ${ow / 2} 0" stroke-dasharray=".08 .06" fill="none"/>`;
      const win = `<rect x="${-ow / 2}" y="-.09" width="${ow}" height=".18" fill="#fff"/><path d="M${-ow / 2} 0H${ow / 2}"/>`;
      return `<g transform="translate(${n(o.x)} ${n(o.y)}) rotate(${n(o.rot)})" stroke="#222" stroke-width=".03">${o.kind === 'pintu' ? door : win}</g>`;
    }),
    ...wires.map(o => `<polyline points="${o.points.map(p => `${p[0]},${p[1]}`).join(' ')}" fill="none" stroke="${own(WIRES, o.type)?.[1] || '#555'}" stroke-width=".035"/>`),
    ...items.map(i => {
      const def = own(SYMBOLS, i.symbol) || SYMBOLS.downlight;
      return `<g transform="translate(${n(i.x)} ${n(i.y)})" color="${def.color}" stroke="${def.color}" fill="#fff" stroke-width=".14"><g transform="rotate(${n(i.rot)}) scale(.14)">${def.d}</g></g>`;
    }),
    // nama ruang di pojok kanan bawah, digambar terakhir dengan tepi putih supaya tidak tertimpa benda
    ...rooms.map(r => `<g text-anchor="end" font-size="${fs}" stroke="#fff" stroke-width="${fs / 3}" paint-order="stroke"><text x="${n(r.x) + n(r.w) - .2}" y="${n(r.y) + n(r.h) - .25 - fs * 1.2}" font-weight="700">${esc(String(r.name ?? '').toUpperCase())}</text><text x="${n(r.x) + n(r.w) - .2}" y="${n(r.y) + n(r.h) - .22}" font-size="${fs * .85}">${size(r.w)} × ${size(r.h)}</text></g>`),
    ...legend.map(([color, text], k) => `<g transform="translate(${x} ${y + h + .6 + k * fs * 1.8})"><circle cx="${fs / 2}" cy="${-fs * .35}" r="${fs / 2}" fill="${color}"/><text x="${fs * 1.6}" font-size="${fs}">${text}</text></g>`),
  ].join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${width} ${height}" width="${Math.round(width * 100)}" height="${Math.round(height * 100)}" font-family="system-ui,sans-serif" fill="#111">
<rect x="${left}" y="${top}" width="${width}" height="${height}" fill="#fff"/>
<text x="${x}" y="${y - .4}" font-size="${fs * 1.5}" font-weight="700">${esc(title)} - Lantai ${floor}</text>
${body}
</svg>`;
}

// daftar benda untuk dibuka di Excel; awalan = + - @ diberi kutip supaya tidak dibaca sebagai rumus
export function itemsCsv(design) {
  const cell = v => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;
  const rows = cleanDesign(design).items || [];
  return [['Lantai', 'Ruang', 'Benda', 'SKU'], ...rows.map(i => [i.floor || 1, i.room, own(SYMBOLS, i.symbol)?.name || i.symbol, i.sku])].map(r => r.map(cell).join(',')).join('\r\n');
}

if (globalThis.process?.argv[1]?.endsWith('plan.js')) {
  const { readFile, writeFile, mkdir } = await import('node:fs/promises');
  const [input, out = '.'] = process.argv.slice(2);
  let row = JSON.parse(await readFile(input, 'utf8'));
  row = row.rc ?? (Array.isArray(row) ? row[0].rc ?? row[0] : row); // terima juga hasil mentah execute_sql
  const data = row.data ?? row.design ?? row, name = row.name || 'Denah';
  const file = String(name).replace(/[^\p{L}\p{N}-]+/gu, '-').slice(0, 60) || 'denah';
  await mkdir(out, { recursive: true });
  for (const f of floorsOf(data).length ? floorsOf(data) : [1]) {
    await writeFile(`${out}/${file}-lantai-${f}.svg`, planSvg(data, f, name));
    console.log(`${out}/${file}-lantai-${f}.svg`);
  }
  await writeFile(`${out}/${file}-barang.csv`, '\ufeff' + itemsCsv(data));
  console.log(`${out}/${file}-barang.csv`);
}
