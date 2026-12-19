// Editor denah listrik: lembar gambar 2D (dinding, pintu, jendela, simbol, kabel, ukuran,
// legenda, kotak judul) dan tampilan 3D dari data yang sama. Satuan data: meter.

import { popup } from './popup.js';

// Simbol digambar dalam kotak -1..1. z = tinggi pasang (m).
const c = (r = .8) => `<circle r="${r}"/>`;
const l = (d) => `<path d="${d}"/>`;
const tx = (t) => `<text y=".35" font-size="1" text-anchor="middle" fill="currentColor" stroke="none">${t}</text>`;
export const SYMBOLS = {
  lampu: { name: 'Lampu plafon', g: 'Lampu', z: 2.75, color: '#2f7d32', d: c() },
  downlight: { name: 'Downlight', g: 'Lampu', z: 2.75, color: '#2f7d32', d: c() + c(.3) },
  lampu_dinding: { name: 'Lampu dinding', g: 'Lampu', z: 2.1, color: '#2f7d32', d: c(.6) + l('M-1 0H1M0 -1V1') },
  tube: { name: 'Lampu TL', g: 'Lampu', z: 2.7, color: '#2f7d32', d: '<rect x="-1.6" y="-.4" width="3.2" height=".8"/>' },
  kipas: { name: 'Kipas plafon', g: 'Lampu', z: 2.6, color: '#555', d: c(.3) + l('M-1.8 -1.8L1.8 1.8M1.8 -1.8L-1.8 1.8') },
  exhaust: { name: 'Exhaust fan', g: 'Lampu', z: 2.2, color: '#555', d: c() + l('M-.6 -.6L.6 .6M.6 -.6L-.6 .6M0 -.8V.8M-.8 0H.8') },
  stopkontak6: { name: 'Stop kontak 6A', g: 'Stop kontak & saklar', z: .45, color: '#1d4ed8', d: c() + l('M-.3 -.3V.3M.3 -.3V.3') },
  stopkontak16: { name: 'Stop kontak 16A', g: 'Stop kontak & saklar', z: .45, color: '#1d4ed8', d: c() + l('M0 -1.2V-.2M-.3 .2V.5M.3 .2V.5') },
  saklar: { name: 'Saklar 1 arah', g: 'Stop kontak & saklar', z: 1.35, color: '#1d4ed8', d: c(.35) + l('M.2 -.3L.8 -1.2H1.3') },
  saklar2: { name: 'Saklar 2 arah', g: 'Stop kontak & saklar', z: 1.35, color: '#1d4ed8', d: c(.35) + l('M.2 -.3L.8 -1.2H1.3M-.2 .3L-.8 1.2H-1.3') },
  saklar3: { name: 'Saklar 3 arah', g: 'Stop kontak & saklar', z: 1.35, color: '#1d4ed8', d: c(.35) + l('M.2 -.3L.8 -1.2H1.3M-.2 .3L-.8 1.2H-1.3M-.35 0H-1.3') },
  db: { name: 'Panel DB / MCB', g: 'Stop kontak & saklar', z: 1.6, color: '#b91c1c', d: '<rect x="-1.4" y="-.8" width="2.8" height="1.6"/>' + tx('DB') },
  panel: { name: 'Panel smart home', g: 'Smart home', z: 1.35, color: '#6d28d9', d: '<rect x="-1" y="-.8" width="2" height="1.6" rx=".25"/>' + tx('P') },
  gateway: { name: 'Gateway', g: 'Smart home', z: 2.2, color: '#6d28d9', d: '<rect x="-1" y="-.8" width="2" height="1.6" rx=".25"/>' + tx('GW') },
  relay: { name: 'Relay module', g: 'Smart home', z: 1.7, color: '#6d28d9', d: '<rect x="-1" y="-.8" width="2" height="1.6"/>' + tx('R') },
  sensor: { name: 'Sensor', g: 'Smart home', z: 2.5, color: '#6d28d9', d: l('M0 -1L1 .8H-1Z') },
  cctv: { name: 'CCTV', g: 'Smart home', z: 2.6, color: '#6d28d9', d: c(.6) + l('M.4 -.4L1.4 -1V1L.4 .4') },
  ap: { name: 'Access point', g: 'Smart home', z: 2.75, color: '#6d28d9', d: c(.25) + l('M-.8 -.3Q0 -1.2 .8 -.3M-.5 0Q0 -.6 .5 0') },
  ac: { name: 'AC', g: 'Smart home', z: 2.3, color: '#0369a1', d: '<rect x="-1.6" y="-.6" width="3.2" height="1.2"/>' + tx('AC') },
};
// Perabot: ukuran nyata dalam meter [lebar, panjang, tinggi].
export const FURNITURE = {
  sofa: ['Sofa', 2, .85, .8], kasur: ['Kasur', 1.8, 2, .5], meja_makan: ['Meja makan', 1.8, .9, .75], meja: ['Meja', 1.2, .6, .75],
  kursi: ['Kursi', .5, .5, .9], lemari: ['Lemari', 1.8, .6, 2.2], kompor: ['Kompor', .7, .55, .9], wastafel: ['Wastafel', .6, .45, .85],
  kloset: ['Kloset', .4, .65, .45], mesin_cuci: ['Mesin cuci', .6, .6, .9], tangga: ['Tangga', 1.2, 3, 1.4], lift: ['Lift', 1.5, 1.5, 2.4],
};
const WIRES = { lampu: ['Kabel lampu', '#2f7d32', 2.75], daya: ['Kabel daya', '#dc2626', .3] };

const num = v => Number(v) || 0;
const r2 = v => Math.round(v * 20) / 20; // kelipatan 5 cm
const symbolFor = i => SYMBOLS[i.symbol] ? i.symbol : null;
export const guessSymbol = p => {
  const t = `${p.grp} ${p.sub_grp} ${p.name}`.toLowerCase();
  return /driver|psu|power/.test(t) ? 'relay' : /gateway/.test(t) ? 'gateway' : /panel|pad/.test(t) ? 'panel' : /sensor/.test(t) ? 'sensor'
    : /cctv|camera/.test(t) ? 'cctv' : /relay/.test(t) ? 'relay' : /stop ?kontak|socket/.test(t) ? 'stopkontak16' : /saklar|switch/.test(t) ? 'saklar' : 'downlight';
};

export async function editor({ el, design, items: products, save, quote, check, esc, rp, fmt, ask }) {
  const data = design.data;
  for (const k of ['rooms', 'items', 'wires', 'openings', 'furniture']) data[k] ??= [];
  data.unit ??= 'm';
  const bySku = Object.fromEntries(products.map(p => [p.sku, p]));
  let view = '2d', tool = 'pilih', place = null, sel = null, dirty = false, angle = .7, box = null, wire = null;
  const history = [];
  const push = () => { history.push(JSON.stringify(data)); if (history.length > 100) history.shift(); dirty = true; };

  const len = m => {
    if (data.unit !== 'ft') return (+m.toFixed(2)).toLocaleString('id-ID') + ' m';
    const inch = Math.round(m * 39.3701); return `${Math.floor(inch / 12)}'-${inch % 12}"`;
  };
  const toM = v => data.unit === 'ft' ? num(v) * .3048 : num(v);
  const extent = () => {
    const xs = data.rooms.flatMap(r => [num(r.x), num(r.x) + num(r.w)]), ys = data.rooms.flatMap(r => [num(r.y), num(r.y) + num(r.h)]);
    if (!xs.length) return { x: 0, y: 0, w: 10, h: 8 };
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  };
  const roomAt = (x, y) => data.rooms.find(r => x >= r.x && x <= r.x + num(r.w) && y >= r.y && y <= r.y + num(r.h));
  const wireLength = type => data.wires.filter(w => w.type === type).reduce((s, w) => s + w.points.reduce((t, p, i) => i ? t + Math.hypot(p[0] - w.points[i - 1][0], p[1] - w.points[i - 1][1]) : 0, 0), 0);
  const skuLines = () => Object.values(data.items.filter(i => i.sku).reduce((m, i) => {
    (m[i.sku + '|' + (i.room || '')] ??= { sku: i.sku, room: i.room || '', qty: 0 }).qty++; return m;
  }, {}));

  el.innerHTML = `<div class="toolbar">${[['pilih', 'Pilih / geser'], ['ruang', 'Gambar ruang'], ['pintu', 'Pintu'], ['jendela', 'Jendela'], ['lampu', 'Kabel lampu'], ['daya', 'Kabel daya']]
    .map(([k, t]) => `<button data-tool="${k}">${t}</button>`).join('')}
    <span class="sep"></span><button data-act="undo">Undo</button><button data-act="view">2D / 3D</button><button data-act="unit">m / feet</button><button data-act="fit">Pas layar</button>
    <span class="sep"></span><button data-act="svg">Unduh gambar</button><button data-act="print">Cetak / PDF</button><button data-act="save" class="primary">Simpan</button><button data-act="quote" class="primary">Buat quotation</button></div>
    <p class="hint"></p>
    <div class="denah"><div class="panel palette"><input class="q" placeholder="cari simbol atau barang"><div class="cat"></div></div>
    <div class="canvas"></div><div class="panel side"><div class="props"></div><div class="need"></div></div></div>`;
  const q = s => el.querySelector(s);
  const icon = k => `<svg viewBox="-2 -2 4 4" width="22" height="22" fill="none" stroke="${SYMBOLS[k].color}" color="${SYMBOLS[k].color}" stroke-width=".18">${SYMBOLS[k].d}</svg>`;

  function palette() {
    const f = q('.q').value.toLowerCase();
    const chip = (key, html) => `<div class="chip ${place === key ? 'on' : ''}" draggable="true" data-key="${esc(key)}">${html}</div>`;
    const groups = {};
    for (const [k, s] of Object.entries(SYMBOLS)) if (s.name.toLowerCase().includes(f)) (groups[s.g] ??= []).push(chip('s:' + k, icon(k) + esc(s.name)));
    groups['Barang stok'] = products.filter(p => `${p.sku} ${p.name} ${p.grp}`.toLowerCase().includes(f)).map(p => chip('p:' + p.sku, `${icon(guessSymbol(p))}<span>${esc(p.name)}<br><small>${esc(p.sku)} · tersedia ${fmt(p.available)}</small></span>`));
    groups.Perabot = Object.entries(FURNITURE).filter(([, v]) => v[0].toLowerCase().includes(f)).map(([k, v]) => chip('f:' + k, `▭ <span>${v[0]}</span>`));
    q('.cat').innerHTML = Object.entries(groups).filter(([, a]) => a.length).map(([g, a]) => `<h4>${esc(g)}</h4>${a.join('')}`).join('');
  }

  function add(key, p) {
    const [kind, id] = [key[0], key.slice(2)];
    push();
    if (kind === 'f') { sel = { type: id, ...p, rot: 0 }; data.furniture.push(sel); }
    else {
      // simbol baru mengikuti barang yang sudah dipakai simbol sejenis
      const sku = kind === 'p' ? id : data.items.find(i => i.symbol === id && i.sku)?.sku;
      sel = { symbol: kind === 's' ? id : guessSymbol(bySku[id]), ...(sku && { sku }), ...p, room: roomAt(p.x, p.y)?.name || '', rot: 0 };
      data.items.push(sel);
    }
    draw();
  }

  // ---- 2D ----
  function sheet() {
    const e = extent(), m = 1.2, legendW = Math.max(3.6, e.w * .3), fs = Math.max(.16, e.w / 75);
    const used = [...new Set(data.items.map(symbolFor).filter(Boolean))];
    const rows = [...used.map(k => [k, SYMBOLS[k].name, data.items.filter(i => i.symbol === k).length]), ...Object.entries(WIRES).filter(([t]) => data.wires.some(w => w.type === t)).map(([t, v]) => ['wire:' + t, v[0], len(wireLength(t))])];
    const lx = e.x + e.w + m, rh = fs * 2;
    const titleY = e.y + rh * (rows.length + 2) + .4;
    const H = Math.max(e.h + m * 2, titleY - e.y + rh * 7 + m);
    return { e, m, fs, rows, lx, rh, titleY, legendW, vb: { x: e.x - m, y: e.y - m, w: e.w + m * 2 + legendW + .4, h: H } };
  }

  function dimension(x1, y1, x2, y2, label, fs) {
    const v = x1 === x2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, t = v ? 'M-.15 0H.15' : 'M0 -.15V.15';
    return `<g stroke="#444" stroke-width=".015"><path d="M${x1} ${y1}L${x2} ${y2}"/><path d="${t}" transform="translate(${x1} ${y1})"/><path d="${t}" transform="translate(${x2} ${y2})"/></g>
      <text x="${mx}" y="${my}" font-size="${fs}" text-anchor="middle" ${v ? `transform="rotate(-90 ${mx} ${my})"` : ''} dy="-.1">${esc(label)}</text>`;
  }

  function svg2d() {
    const s = sheet(), { e, fs } = s;
    box ??= { ...s.vb };
    const rect = (r, extra) => `<rect x="${num(r.x)}" y="${num(r.y)}" width="${num(r.w)}" height="${num(r.h)}" ${extra}/>`;
    const hi = o => o === sel ? '#ea580c' : null;
    const furniture = data.furniture.map((f, n) => {
      const [name, w, h] = FURNITURE[f.type] || FURNITURE.meja;
      const steps = f.type === 'tangga' ? Array.from({ length: 11 }, (_, i) => `<path d="M${-w / 2} ${-h / 2 + (i + 1) * h / 12}H${w / 2}"/>`).join('') : f.type === 'lift' ? `<path d="M${-w / 2} ${-h / 2}L${w / 2} ${h / 2}M${w / 2} ${-h / 2}L${-w / 2} ${h / 2}"/>` : '';
      return `<g data-f="${n}" transform="translate(${num(f.x)} ${num(f.y)}) rotate(${num(f.rot)})" fill="#efe6d6" stroke="${hi(f) || '#8a7a5c'}" stroke-width=".025"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx=".06"/>${steps}<text y="${fs * .3}" font-size="${fs * .7}" text-anchor="middle" fill="#6b5d43" stroke="none">${name}</text></g>`;
    }).join('');
    const openings = data.openings.map((o, n) => {
      const w = num(o.w), col = hi(o) || '#222';
      const door = `<rect x="${-w / 2}" y="-.1" width="${w}" height=".2" fill="#fff" stroke="none"/><path d="M${-w / 2} 0V${-w}" /><path d="M${-w / 2} ${-w}A${w} ${w} 0 0 1 ${w / 2} 0" stroke-dasharray=".08 .06" fill="none"/>`;
      const win = `<rect x="${-w / 2}" y="-.09" width="${w}" height=".18" fill="#fff"/><path d="M${-w / 2} 0H${w / 2}" stroke="#2563eb"/>`;
      return `<g data-o="${n}" transform="translate(${num(o.x)} ${num(o.y)}) rotate(${num(o.rot)})" stroke="${col}" stroke-width=".03">${o.kind === 'pintu' ? door : win}</g>`;
    }).join('');
    const wires = [...data.wires, ...(wire ? [wire] : [])].map((w, n) =>
      `<polyline data-w="${n}" points="${w.points.map(p => `${num(p[0])},${num(p[1])}`).join(' ')}" fill="none" stroke="${hi(w) || WIRES[w.type]?.[1] || '#555'}" stroke-width=".035" stroke-linejoin="round"/>`).join('');
    const symbols = data.items.map((i, n) => {
      const def = SYMBOLS[i.symbol] || SYMBOLS.downlight;
      return `<g data-i="${n}" transform="translate(${num(i.x)} ${num(i.y)})" color="${hi(i) || def.color}" stroke="${hi(i) || def.color}" fill="#fff" stroke-width=".14">
        <circle r=".22" fill="transparent" stroke="none"/><g transform="rotate(${num(i.rot)}) scale(.14)">${def.d}</g></g>`;
    }).join('');
    const legend = `<g transform="translate(${s.lx} ${e.y})"><rect width="${s.legendW}" height="${s.rh * (s.rows.length + 1.5)}" fill="#fff" stroke="#222" stroke-width=".025"/>
      <text x="${s.legendW / 2}" y="${s.rh * .75}" font-size="${fs * 1.2}" font-weight="700" text-anchor="middle">LEGENDA</text>
      ${s.rows.map(([k, name, qty], i) => {
        const mark = k.startsWith('wire:') ? `<path d="M.15 0H.75" stroke="${WIRES[k.slice(5)][1]}" stroke-width=".05"/>` : `<g transform="translate(.45 0) scale(${fs * .55})" fill="none" stroke="${SYMBOLS[k].color}" color="${SYMBOLS[k].color}" stroke-width=".18">${SYMBOLS[k].d}</g>`;
        return `<g transform="translate(0 ${s.rh * (i + 1.7)})">${mark}<text x="1" y="${fs * .35}" font-size="${fs}">${esc(name)}</text><text x="${s.legendW - .2}" y="${fs * .35}" font-size="${fs}" text-anchor="end">${esc(qty)}</text></g>`;
      }).join('')}</g>`;
    const info = [['PROYEK', design.name], ['CUSTOMER', design.customer || '-'], ['GAMBAR', 'Denah listrik & smart home'], ['REVISI', design.rev], ['TANGGAL', new Date().toLocaleDateString('id-ID')]];
    const title = `<g transform="translate(${s.lx} ${s.titleY})"><rect width="${s.legendW}" height="${s.rh * 6.4}" fill="#fff" stroke="#222" stroke-width=".025"/>
      ${info.map(([k, v], i) => `<text x=".2" y="${s.rh * (i * 1.2 + .7)}" font-size="${fs * .75}" fill="#666">${k}</text><text x="${s.legendW - .2}" y="${s.rh * (i * 1.2 + .7)}" font-size="${fs}" text-anchor="end">${esc(v)}</text>`).join('')}</g>`;
    const dims = data.rooms.length ? dimension(e.x, e.y - .55, e.x + e.w, e.y - .55, len(e.w), fs) + dimension(e.x - .55, e.y, e.x - .55, e.y + e.h, len(e.h), fs) : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.x} ${box.y} ${box.w} ${box.h}" font-family="system-ui,sans-serif" fill="#111">
      <rect x="-500" y="-500" width="1000" height="1000" fill="#fff"/>
      ${data.rooms.map((r, n) => `<g data-r="${n}">${rect(r, `fill="#faf7f0" stroke="${hi(r) || '#2b2b2b'}" stroke-width=".16"`)}</g>`).join('')}
      ${furniture}${openings}
      ${data.rooms.map(r => `<g pointer-events="none" text-anchor="middle"><text x="${num(r.x) + r.w / 2}" y="${num(r.y) + r.h / 2}" font-size="${fs * 1.1}" font-weight="700">${esc(String(r.name).toUpperCase())}</text><text x="${num(r.x) + r.w / 2}" y="${num(r.y) + r.h / 2 + fs * 1.3}" font-size="${fs * .85}">${esc(len(num(r.w)))} × ${esc(len(num(r.h)))}</text></g>`).join('')}
      ${wires}${symbols}${dims}${legend}${title}</svg>`;
  }

  function bind2d() {
    const svg = q('.canvas svg');
    const pos = ev => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(q('.canvas svg').getScreenCTM().inverse()); return { x: r2(p.x), y: r2(p.y) }; };
    const drag = (move, up) => {
      const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', stop); up?.(); };
      addEventListener('pointermove', move); addEventListener('pointerup', stop);
    };
    // tempel pintu/jendela ke dinding terdekat
    const snapWall = p => {
      let best;
      for (const r of data.rooms) for (const [x1, y1, x2, y2] of [[r.x, r.y, r.x + r.w, r.y], [r.x, r.y + r.h, r.x + r.w, r.y + r.h], [r.x, r.y, r.x, r.y + r.h], [r.x + r.w, r.y, r.x + r.w, r.y + r.h]].map(a => a.map(num))) {
        const x = Math.min(Math.max(p.x, x1), x2), y = Math.min(Math.max(p.y, y1), y2), d = Math.hypot(p.x - x, p.y - y);
        if (!best || d < best.d) best = { x: r2(x), y: r2(y), d, rot: y1 === y2 ? (y1 === num(r.y) ? 180 : 0) : (x1 === num(r.x) ? 90 : 270) };
      }
      return best;
    };
    svg.ondragover = ev => ev.preventDefault();
    svg.ondrop = ev => { ev.preventDefault(); const key = ev.dataTransfer.getData('text/plain'); if (/^[spf]:/.test(key)) add(key, pos(ev)); };
    svg.onwheel = ev => {
      ev.preventDefault();
      const p = pos(ev), k = ev.deltaY > 0 ? 1.1 : .9;
      box = { x: p.x - (p.x - box.x) * k, y: p.y - (p.y - box.y) * k, w: box.w * k, h: box.h * k };
      svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);
    };
    svg.ondblclick = () => finishWire();
    svg.onpointerdown = ev => {
      if (ev.button) return;
      const p = pos(ev);
      if (place) return add(place, p);
      if (tool === 'pintu' || tool === 'jendela') {
        const w = snapWall(p); if (!w) return;
        push(); sel = { kind: tool, x: w.x, y: w.y, rot: w.rot, w: tool === 'pintu' ? .9 : 1.2 }; data.openings.push(sel); return draw();
      }
      if (tool === 'lampu' || tool === 'daya') {
        const near = data.items.find(i => Math.hypot(i.x - p.x, i.y - p.y) < .25);
        const pt = near ? [num(near.x), num(near.y)] : [p.x, p.y];
        wire ??= { type: tool, points: [] };
        const last = wire.points.at(-1);
        if (!last || last[0] !== pt[0] || last[1] !== pt[1]) wire.points.push(pt);
        return draw();
      }
      if (tool === 'ruang') {
        push();
        const r = { name: 'Ruang ' + (data.rooms.length + 1), x: p.x, y: p.y, w: .1, h: .1 };
        data.rooms.push(r); sel = r;
        return drag(mv => { const b = pos(mv); Object.assign(r, { x: Math.min(p.x, b.x), y: Math.min(p.y, b.y), w: r2(Math.abs(b.x - p.x)), h: r2(Math.abs(b.y - p.y)) }); q('.canvas').innerHTML = svg2d(); },
          () => { if (r.w < .5 || r.h < .5) { data.rooms.splice(data.rooms.indexOf(r), 1); sel = null; history.pop(); } draw(); });
      }
      const g = ev.target.closest('[data-i],[data-f],[data-o],[data-w],[data-r]');
      sel = !g ? null : g.dataset.i != null ? data.items[g.dataset.i] : g.dataset.f != null ? data.furniture[g.dataset.f]
        : g.dataset.o != null ? data.openings[g.dataset.o] : g.dataset.w != null ? data.wires[g.dataset.w] : data.rooms[g.dataset.r];
      if (!sel) { // geser lembar
        const start = { x: ev.clientX, y: ev.clientY, bx: box.x, by: box.y }, k = 1 / svg.getScreenCTM().a;
        drag(mv => { box.x = start.bx - (mv.clientX - start.x) * k; box.y = start.by - (mv.clientY - start.y) * k; svg.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`); }, () => draw());
        return;
      }
      if (sel.points) return draw();
      const obj = sel, orig = { x: num(obj.x), y: num(obj.y) };
      // geser ruang: isi, pintu/jendela di dindingnya, dan titik kabel di dalamnya ikut
      const isRoom = data.rooms.includes(obj);
      const inRoom = (x, y) => x >= orig.x - .05 && x <= orig.x + num(obj.w) + .05 && y >= orig.y - .05 && y <= orig.y + num(obj.h) + .05;
      const inside = isRoom ? [...data.items, ...data.furniture, ...data.openings].filter(i => inRoom(i.x, i.y)).map(i => [i, i.x, i.y]) : [];
      const points = isRoom ? data.wires.flatMap(w => w.points).filter(pt => inRoom(pt[0], pt[1])).map(pt => [pt, pt[0], pt[1]]) : [];
      let moved = false;
      drag(mv => {
        const n = pos(mv), dx = n.x - p.x, dy = n.y - p.y;
        if (!moved && !dx && !dy) return;
        if (!moved) { push(); moved = true; }
        obj.x = r2(orig.x + dx); obj.y = r2(orig.y + dy);
        for (const [i, x, y] of inside) { i.x = r2(x + dx); i.y = r2(y + dy); }
        for (const [pt, x, y] of points) { pt[0] = r2(x + dx); pt[1] = r2(y + dy); }
        if (obj.symbol) obj.room = roomAt(obj.x, obj.y)?.name || '';
        if (obj.kind) Object.assign(obj, (({ x, y, rot }) => ({ x, y, rot }))(snapWall(obj)));
        q('.canvas').innerHTML = svg2d();
      }, () => draw());
    };
  }

  function finishWire() {
    if (wire?.points.length > 1) { push(); data.wires.push(wire); }
    wire = null; draw();
  }

  // ---- 3D: proyeksi isometrik, digambar dari belakang ke depan. Geser untuk memutar. ----
  function draw3d() {
    q('.canvas').innerHTML = '<canvas></canvas>';
    const cv = q('.canvas canvas'), dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const e = extent(), s = Math.min(W / (Math.hypot(e.w, e.h) + 1), H / (Math.hypot(e.w, e.h) * .65 + 3));
    const rot = (x, y) => { const X = x - e.x - e.w / 2, Y = y - e.y - e.h / 2; return [X * Math.cos(angle) - Y * Math.sin(angle), X * Math.sin(angle) + Y * Math.cos(angle)]; };
    const P = (x, y, z) => { const [a, b] = rot(x, y); return [W / 2 + s * a, H / 2 + s * (b * .55 - z * .8) + s * .8]; };
    const faces = [];
    const face = (pts, fill, stroke = '#33333388', bias = 0) => faces.push({ pts, fill, stroke, d: pts.reduce((t, p) => t + rot(p[0], p[1])[1], 0) / pts.length + bias });
    for (const r of data.rooms) face([[r.x, r.y, 0], [r.x + r.w, r.y, 0], [r.x + r.w, r.y + r.h, 0], [r.x, r.y + r.h, 0]].map(p => p.map(num)), '#f3ecdd', '#8884', -1000);
    // dinding dipotong di posisi pintu/jendela
    const seen = new Set();
    for (const r of data.rooms) for (const [x1, y1, x2, y2] of [[r.x, r.y, r.x + r.w, r.y], [r.x + r.w, r.y, r.x + r.w, r.y + r.h], [r.x, r.y + r.h, r.x + r.w, r.y + r.h], [r.x, r.y, r.x, r.y + r.h]].map(a => a.map(num))) {
      const key = [x1, y1, x2, y2].join();
      if (seen.has(key)) continue; seen.add(key);
      const L = Math.hypot(x2 - x1, y2 - y1); if (!L) continue;
      const at = t => [x1 + (x2 - x1) * t / L, y1 + (y2 - y1) * t / L];
      const holes = data.openings.map(o => {
        const t = ((o.x - x1) * (x2 - x1) + (o.y - y1) * (y2 - y1)) / L, off = Math.abs((o.x - x1) * (y2 - y1) - (o.y - y1) * (x2 - x1)) / L;
        return off < .1 && t > 0 && t < L ? { a: Math.max(0, t - o.w / 2), b: Math.min(L, t + o.w / 2), kind: o.kind } : null;
      }).filter(Boolean).sort((a, b) => a.a - b.a);
      const panel = (a, b, z1, z2, fill) => { if (b - a > .01) face([[...at(a), z1], [...at(b), z1], [...at(b), z2], [...at(a), z2]], fill); };
      const solid = (a, b, z1, z2) => { for (let t = a; t < b - .01; t += 1) panel(t, Math.min(t + 1, b), z1, z2, '#c9d3d666'); };
      let cur = 0;
      for (const h of holes) {
        solid(cur, h.a, 0, 2.8);
        if (h.kind === 'jendela') { panel(h.a, h.b, 0, .9, '#c9d3d666'); panel(h.a, h.b, .9, 2.1, '#60a5fa55'); }
        panel(h.a, h.b, 2.1, 2.8, '#c9d3d666');
        cur = h.b;
      }
      solid(cur, L, 0, 2.8);
    }
    for (const f of data.furniture) {
      const [, w, h, z] = FURNITURE[f.type] || FURNITURE.meja, a = num(f.rot) * Math.PI / 180;
      const corner = (dx, dy, zz) => [num(f.x) + dx * Math.cos(a) - dy * Math.sin(a), num(f.y) + dx * Math.sin(a) + dy * Math.cos(a), zz];
      const c4 = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
      c4.forEach(([x, y], i) => { const [x2, y2] = c4[(i + 1) % 4]; face([corner(x, y, 0), corner(x2, y2, 0), corner(x2, y2, z), corner(x, y, z)], '#d9c9a8'); });
      face(c4.map(([x, y]) => corner(x, y, z)), '#efe2c4', undefined, .05);
    }
    faces.sort((a, b) => a.d - b.d);
    for (const f of faces) {
      g.beginPath(); f.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...P(...p))); g.closePath();
      g.fillStyle = f.fill; g.fill(); g.strokeStyle = f.stroke; g.stroke();
    }
    for (const w of data.wires) {
      g.beginPath(); w.points.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...P(num(p[0]), num(p[1]), WIRES[w.type]?.[2] ?? 1)));
      g.strokeStyle = WIRES[w.type]?.[1] || '#555'; g.lineWidth = 1.5; g.stroke(); g.lineWidth = 1;
    }
    for (const i of data.items) {
      const def = SYMBOLS[i.symbol] || SYMBOLS.downlight, [x, y] = P(num(i.x), num(i.y), def.z), [fx, fy] = P(num(i.x), num(i.y), 0);
      g.beginPath(); g.moveTo(fx, fy); g.lineTo(x, y); g.strokeStyle = '#0002'; g.stroke();
      g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = def.color; g.fill(); g.strokeStyle = '#fff'; g.stroke();
    }
    g.fillStyle = '#111'; g.font = '600 12px system-ui'; g.textAlign = 'center';
    for (const r of data.rooms) g.fillText(r.name, ...P(num(r.x) + r.w / 2, num(r.y) + r.h / 2, 0));
    cv.onpointerdown = ev => {
      let last = ev.clientX;
      const move = mv => { angle += (mv.clientX - last) / 150; last = mv.clientX; draw3d(); };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    };
  }

  // ---- panel kanan ----
  function props() {
    const p = q('.props');
    if (!sel) return void (p.innerHTML = '<b>Properti</b><p class="hint">Klik benda di gambar untuk mengubahnya.</p>');
    const field = (label, k, value, type = 'text') => `<label>${label}<input data-k="${k}" type="${type}" step="any" value="${esc(value)}"></label>`;
    let html = '';
    if (data.rooms.includes(sel)) html = field('Nama ruang', 'name', sel.name) + field(`Lebar (${data.unit})`, 'w', +(data.unit === 'ft' ? sel.w / .3048 : +sel.w).toFixed(2), 'number') + field(`Panjang (${data.unit})`, 'h', +(data.unit === 'ft' ? sel.h / .3048 : +sel.h).toFixed(2), 'number') + field('Posisi x (m)', 'x', sel.x, 'number') + field('Posisi y (m)', 'y', sel.y, 'number');
    else if (sel.points) html = `<p>${esc(WIRES[sel.type]?.[0])}</p>`;
    else if (sel.kind) html = `<p>${sel.kind === 'pintu' ? 'Pintu' : 'Jendela'}</p>` + field(`Lebar (${data.unit})`, 'w', +(data.unit === 'ft' ? sel.w / .3048 : +sel.w).toFixed(2), 'number');
    else if (sel.type) html = `<p>${esc(FURNITURE[sel.type]?.[0])}</p>`;
    else html = `<p><b>${esc(SYMBOLS[sel.symbol]?.name)}</b><br><small>${esc(sel.room || 'di luar ruang')}</small></p>
      <label>Barang stok (untuk quotation)<select data-k="sku"><option value="">— belum dipilih —</option>${products.map(x => `<option value="${esc(x.sku)}" ${x.sku === sel.sku ? 'selected' : ''}>${esc(x.sku)} · ${esc(x.name)}</option>`).join('')}</select></label>
      <button data-p="all">Pakai barang ini untuk semua ${esc(SYMBOLS[sel.symbol]?.name)}</button>`;
    p.innerHTML = `<b>Properti</b>${html}<div class="bar">${!sel.points && !data.rooms.includes(sel) ? '<button data-p="rot">Putar 90°</button>' : ''}${!sel.points ? '<button data-p="copy">Duplikat</button>' : ''}<button data-p="del">Hapus</button></div>`;
  }
  const listOf = o => ['rooms', 'items', 'furniture', 'openings', 'wires'].map(k => data[k]).find(a => a.includes(o));
  q('.props').onchange = ev => {
    const k = ev.target.dataset.k, v = ev.target.value; if (!k || !sel) return;
    push();
    if (k === 'sku') { if (v) sel.sku = v; else delete sel.sku; }
    else if (k === 'name') { for (const i of data.items) if (roomAt(i.x, i.y) === sel) i.room = v; sel.name = v; }
    else if (k === 'w' || k === 'h') sel[k] = Math.max(.3, toM(v));
    else sel[k] = num(v);
    draw();
  };
  q('.props').onclick = ev => {
    const a = ev.target.dataset.p; if (!a || !sel) return;
    push();
    if (a === 'del') { const list = listOf(sel); list.splice(list.indexOf(sel), 1); sel = null; }
    else if (a === 'rot') sel.rot = (num(sel.rot) + 90) % 360;
    else if (a === 'copy') { const copy = { ...sel, x: num(sel.x) + .5, y: num(sel.y) + .5 }; listOf(sel).push(copy); sel = copy; }
    else if (a === 'all') for (const i of data.items) if (i.symbol === sel.symbol) { if (sel.sku) i.sku = sel.sku; else delete i.sku; }
    draw();
  };

  let seq = 0;
  async function need() {
    const mine = ++seq, lines = skuLines(), noSku = {};
    for (const i of data.items) if (!i.sku) noSku[i.symbol] = (noSku[i.symbol] || 0) + 1;
    const r = lines.length ? await check(lines) : null;
    if (mine !== seq) return;
    const bySum = Object.values((r?.lines || []).reduce((m, x) => { (m[x.sku] ??= { ...x, qty: 0, total: 0 }); m[x.sku].qty += Number(x.qty); m[x.sku].total += Number(x.total); return m; }, {}));
    q('.need').innerHTML = `<hr><b>Kebutuhan</b> ${dirty ? '<small class="menipis">belum disimpan</small>' : ''}
      ${(r?.warnings || []).map(w => `<div class="warn">${esc(w)}</div>`).join('')}
      ${Object.keys(noSku).length ? `<div class="warn">Belum dipilih barangnya: ${Object.entries(noSku).map(([k, n]) => `${n} ${esc(SYMBOLS[k]?.name || k)}`).join(', ')}</div>` : ''}
      <table class="mini">${bySum.map(x => `<tr><td>${fmt(x.qty)}×</td><td>${esc(x.name)}</td><td class="num">${rp(x.total)}</td></tr>`).join('')}</table>
      <p><b>Total barang ${rp(r?.total || 0)}</b></p>
      ${Object.entries(WIRES).map(([t, [name]]) => data.wires.some(w => w.type === t) ? `<p>${name}: ${len(wireLength(t))}<br><small>jalur datar saja, belum turun dinding dan cadangan</small></p>` : '').join('')}`;
  }

  const HINTS = { pilih: 'Seret benda untuk memindahkan, seret area kosong untuk menggeser, roda mouse untuk zoom.', ruang: 'Tekan dan seret untuk menggambar ruang.', pintu: 'Klik dekat dinding.', jendela: 'Klik dekat dinding.', lampu: 'Klik titik demi titik (menempel ke simbol). Klik ganda atau Enter untuk selesai.', daya: 'Klik titik demi titik. Klik ganda atau Enter untuk selesai.' };
  function draw() {
    for (const b of el.querySelectorAll('[data-tool]')) b.classList.toggle('on', b.dataset.tool === tool && !place);
    q('.hint').textContent = place ? 'Klik di gambar untuk menaruh. Esc untuk berhenti.' : HINTS[tool];
    if (view === '2d') { q('.canvas').innerHTML = svg2d(); bind2d(); } else draw3d();
    props(); need().catch(err => (q('.need').textContent = err.message));
  }

  const file = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href); };
  const fullSheet = () => { const keep = [box, sel, view]; box = null; sel = null; const out = svg2d(); [box, sel, view] = keep; return out; };
  async function persist() { await save(); dirty = false; draw(); }

  el.querySelector('.toolbar').onclick = async ev => {
    const { tool: t, act } = ev.target.dataset;
    try {
      if (t) { if (wire) finishWire(); tool = t; place = null; view = '2d'; palette(); draw(); }
      else if (act === 'undo') { if (wire) wire = null; else { const last = history.pop(); if (last) Object.assign(data, JSON.parse(last)); } sel = null; draw(); }
      else if (act === 'view') { view = view === '2d' ? '3d' : '2d'; draw(); }
      else if (act === 'unit') { data.unit = data.unit === 'm' ? 'ft' : 'm'; dirty = true; draw(); }
      else if (act === 'fit') { box = null; draw(); }
      else if (act === 'svg') file(`${design.name}.svg`, new Blob([fullSheet()], { type: 'image/svg+xml' }));
      else if (act === 'print') { const d = document.createElement('div'); d.id = 'printsheet'; d.innerHTML = fullSheet(); document.body.append(d); document.body.classList.add('printing'); print(); d.remove(); document.body.classList.remove('printing'); }
      else if (act === 'save') await persist();
      else if (act === 'quote') {
        if (!skuLines().length) return popup('Belum ada simbol yang dipasangkan ke barang stok. Klik simbol, pilih barangnya.');
        if (dirty) await persist();
        quote(skuLines());
      }
    } catch (err) { popup(err.message, { title: 'Gagal' }); }
  };
  q('.q').oninput = palette;
  q('.cat').ondragstart = ev => ev.dataTransfer.setData('text/plain', ev.target.closest('[data-key]').dataset.key);
  q('.cat').onclick = ev => { const k = ev.target.closest('[data-key]')?.dataset.key; if (!k) return; place = place === k ? null : k; tool = 'pilih'; view = '2d'; palette(); draw(); };
  const keys = ev => {
    if (!el.isConnected) return removeEventListener('keydown', keys);
    if (/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)) return;
    if (ev.key === 'Escape') { place = null; wire = null; sel = null; tool = 'pilih'; palette(); draw(); }
    else if (ev.key === 'Enter' && wire) finishWire();
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel) { ev.preventDefault(); push(); const list = listOf(sel); list.splice(list.indexOf(sel), 1); sel = null; draw(); }
  };
  addEventListener('keydown', keys);
  palette(); draw();
}
