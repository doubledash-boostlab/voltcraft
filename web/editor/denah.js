// Editor denah listrik: lembar gambar 2D (dinding, pintu, jendela, simbol, kabel, ukuran,
// legenda, kotak judul) dan tampilan 3D dari data yang sama. Satuan data: meter.

import { popup } from '../components/popup.js';
import { createView, scene } from './view3d.js';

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

// ruang siap seret: [nama, lebar, panjang]
const ROOMS = [['Ruang kecil', 2, 2], ['Ruang sedang', 3, 3], ['Ruang besar', 4, 5]];
// ikon garis 24x24 untuk rel alat
const TOOL_ICONS = {
  pilih: 'M5 3l6 17 2.5-6.5L20 11z', ruang: 'M4 4h16v16H4z', pintu: 'M6 21V3h10v18M3 21h18M13 12v1',
  jendela: 'M4 4h16v16H4zM12 4v16M4 12h16', lampu: 'M9 18h6M10 21h4M12 3a6 6 0 014 10.5c-.7.7-1 1.5-1 2.5H9c0-1-.3-1.8-1-2.5A6 6 0 0112 3z',
  daya: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4',
};
// kategori di rel kiri; masing-masing membuka daftar bendanya sendiri
const CATS = [['ruang', 'Ruang', TOOL_ICONS.ruang], ['aksesoris', 'Aksesoris', 'M4 13v-2a2 2 0 012-2h12a2 2 0 012 2v2M3 13h18v4H3zM6 17v3M18 17v3M7 9V6h10v3'],
  ['iot', 'IoT', 'M12 18h.01M8.5 14.5a5 5 0 017 0M5.5 11.5a9 9 0 0113 0M2.5 8.5a13 13 0 0119 0'], ['listrik', 'Listrik', 'M13 2L4 14h7l-1 8 9-12h-7z']];
// barang stok masuk kategori mana
const catOf = p => /aksesoris|accessor|driver|psu|kabel/i.test(`${p.grp} ${p.sub_grp} ${p.name}`) ? 'aksesoris' : SYMBOLS[guessSymbol(p)].g === 'Smart home' ? 'iot' : 'listrik';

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
  let view = '2d', cat = null, tool = 'pilih', place = null, sel = null, dirty = false, box = null, wire = null;
  const cam = { yaw: .45, pitch: .9, zoom: 1 }; // kamera 3D
  // lantai: tiap benda punya floor (tanpa floor = lantai 1). preset hanya mengatur apa yang tampil.
  let floor = 1, all = false, preset = 'lengkap';
  const LISTS = ['rooms', 'items', 'furniture', 'openings', 'wires'];
  const floorOf = o => o.floor || 1;
  const onFloor = (k, f = floor) => data[k].filter(o => floorOf(o) === f);
  const floorCount = () => Math.max(1, num(data.floors), ...LISTS.flatMap(k => data[k].map(floorOf)));
  const floors = () => Array.from({ length: floorCount() }, (_, i) => i + 1);
  const here = () => floor > 1 ? { floor } : {};
  const shown = (f = floor) => ({
    rooms: onFloor('rooms', f), openings: onFloor('openings', f),
    furniture: preset === 'lengkap' ? onFloor('furniture', f) : [], wires: preset === 'lengkap' ? onFloor('wires', f) : [],
    items: onFloor('items', f).filter(i => preset !== 'iot' || SYMBOLS[i.symbol]?.g === 'Smart home'),
  });
  const history = [], future = [];
  const push = () => { history.push(JSON.stringify(data)); if (history.length > 100) history.shift(); future.length = 0; dirty = true; };
  const travel = (from, to) => {
    const state = from.pop(); if (!state) return;
    to.push(JSON.stringify(data)); Object.assign(data, JSON.parse(state)); sel = null; dirty = true;
  };

  const len = m => {
    if (data.unit !== 'ft') return (+m.toFixed(2)).toLocaleString('id-ID') + ' m';
    const inch = Math.round(m * 39.3701); return `${Math.floor(inch / 12)}'-${inch % 12}"`;
  };
  const toM = v => data.unit === 'ft' ? num(v) * .3048 : num(v);
  const extent = () => {
    // lantai yang masih kosong memakai bingkai seluruh gedung
    const rooms = !all && onFloor('rooms').length ? onFloor('rooms') : data.rooms;
    const xs = rooms.flatMap(r => [num(r.x), num(r.x) + num(r.w)]), ys = rooms.flatMap(r => [num(r.y), num(r.y) + num(r.h)]);
    if (!xs.length) return { x: 0, y: 0, w: 10, h: 8 };
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  };
  const roomAt = (x, y, f = floor) => onFloor('rooms', f).find(r => x >= r.x && x <= r.x + num(r.w) && y >= r.y && y <= r.y + num(r.h));
  const wireLength = (type, wires = data.wires) => wires.filter(w => w.type === type).reduce((s, w) => s + w.points.reduce((t, p, i) => i ? t + Math.hypot(p[0] - w.points[i - 1][0], p[1] - w.points[i - 1][1]) : 0, 0), 0);
  const skuLines = () => Object.values(data.items.filter(i => i.sku).reduce((m, i) => {
    (m[i.sku + '|' + (i.room || '')] ??= { sku: i.sku, room: i.room || '', qty: 0 }).qty++; return m;
  }, {}));

  const side = () => { try { return localStorage.getItem('vc_fp_side') !== 'tutup'; } catch { return true; } };
  const line = path => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  el.innerHTML = `<div class="fp nolib${side() ? '' : ' closed'}">
    <div class="fp-top">
      <button data-act="undo">Undo</button><button data-act="redo">Redo</button>
      <span class="fp-gap"></span>
      <button data-act="svg">Unduh gambar</button><button data-act="print">Cetak / PDF</button><button data-act="save" class="primary">Simpan</button><button data-act="quote" class="primary">Buat quotation</button>
    </div>
    <div class="fp-rail">${CATS.map(([k, t, path]) => `<button data-cat="${k}">${line(path)}<span>${t}</span></button>`).join('')}</div>
    <div class="fp-lib">
      <div class="fp-lib-head"><b class="fp-title"></b><button data-act="lib" title="Tutup daftar objek" aria-label="Tutup daftar objek">×</button></div>
      <input class="q" type="search" placeholder="cari nama atau SKU" aria-label="Cari di kategori ini">
      <div class="lib"><div class="cat"></div>
        <details class="fp-stock" open><summary>Barang stok</summary><div class="stock fp-grid"></div></details></div>
    </div>
    <div class="fp-stage">
      <div class="canvas"></div>
      <div class="fp-float fp-zoom"><button data-act="in" title="Perbesar" aria-label="Perbesar">+</button><button data-act="out" title="Perkecil" aria-label="Perkecil">−</button><button data-act="fit" title="Pas layar" aria-label="Pas layar">${line('M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v3M12 19v3M2 12h3M19 12h3')}</button></div>
      <div class="fp-float fp-view"><button data-view="2d">2D</button><button data-view="3d">3D</button></div>
      <div class="fp-float fp-levels"><select class="preset" aria-label="Tampilan"><option value="lengkap">Lengkap</option><option value="ikon">Ikon perangkat saja</option><option value="iot">Smart home saja</option></select><span class="floors"></span></div>
      <div class="fp-float fp-unit"><button data-unit="m">m</button><button data-unit="ft">ft</button></div>
    </div>
    <aside class="fp-side">
      <button class="fp-fold" data-act="side"></button>
      <div class="fp-scroll">
        <div class="props"></div>
        <section class="fp-sec"><h3>Kebutuhan</h3><div class="need"></div></section>
      </div>
    </aside>
  </div>`;
  const q = s => el.querySelector(s);
  const icon = k => `<svg viewBox="-2 -2 4 4" width="26" height="26" fill="none" stroke="${SYMBOLS[k].color}" color="${SYMBOLS[k].color}" stroke-width=".18">${SYMBOLS[k].d}</svg>`;
  const shape = (w, h) => { const s = 30 / Math.max(w, h); return `<svg viewBox="0 0 34 34" width="30" height="30" fill="#efe6d6" stroke="#8a7a5c"><rect x="${17 - w * s / 2}" y="${17 - h * s / 2}" width="${w * s}" height="${h * s}" rx="2"/></svg>`; };
  const shut = new Set(); // kelompok yang dilipat, diingat selama halaman terbuka

  function palette() {
    q('.fp').classList.toggle('nolib', !cat);
    if (!cat) return;
    q('.fp-title').textContent = CATS.find(c => c[0] === cat)[1];
    const f = q('.q').value.trim().toLowerCase();
    const has = t => t.toLowerCase().includes(f);
    // kartu "alat" (t:) dipakai dengan menggambar, bukan diseret
    const chip = (key, html, extra = '') => `<button type="button" class="chip${extra}${place === key || key === 't:' + tool ? ' on' : ''}" draggable="${key[0] !== 't'}" data-key="${esc(key)}">${html}</button>`;
    const card = (key, art, name) => chip(key, `${art}<span>${name}</span>`);
    const tools = list => list.filter(t => has(t[1])).map(([k, name]) => card('t:' + k, line(TOOL_ICONS[k]), name));
    const symbols = group => Object.entries(SYMBOLS).filter(([, s]) => s.g === group && has(s.name)).map(([k, s]) => card('s:' + k, icon(k), esc(s.name)));
    const groups = cat === 'ruang' ? {
      Struktur: [...tools([['ruang', 'Gambar ruang']]), ...[['pintu', 'Pintu'], ['jendela', 'Jendela']].filter(o => has(o[1])).map(([k, name]) => card('o:' + k, line(TOOL_ICONS[k]), name))],
      'Ruang siap pakai': ROOMS.map(([name, w, h], n) => has(name) ? card('r:' + n, shape(w, h), name) : '').filter(Boolean),
    } : cat === 'aksesoris' ? {
      Perabot: Object.entries(FURNITURE).filter(([, v]) => has(v[0])).map(([k, v]) => card('f:' + k, shape(v[1], v[2]), v[0])),
    } : cat === 'iot' ? { 'Smart home': symbols('Smart home') } : {
      Kabel: tools([['lampu', 'Kabel lampu'], ['daya', 'Kabel daya']]),
      Lampu: symbols('Lampu'),
      'Stop kontak & saklar': symbols('Stop kontak & saklar'),
    };
    q('.cat').innerHTML = Object.entries(groups).filter(([, a]) => a.length).map(([g, a]) => `<details data-g="${esc(g)}"${f || !shut.has(g) ? ' open' : ''}><summary>${esc(g)}</summary><div class="fp-grid">${a.join('')}</div></details>`).join('');
    const mine = products.filter(p => catOf(p) === cat);
    q('.fp-stock').hidden = !mine.length;
    q('.stock').innerHTML = mine.filter(p => has(`${p.sku} ${p.name} ${p.grp} ${p.sub_grp || ''}`)).map(p => chip('p:' + p.sku, `${icon(guessSymbol(p))}<span>${esc(p.name)}<br><small>${esc(p.sku)} · tersedia ${fmt(p.available)}</small></span>`, ' wide')).join('') || '<p class="hint">Tidak ada barang yang cocok.</p>';
    for (const box of q('.cat').querySelectorAll('details')) box.ontoggle = () => box.open ? shut.delete(box.dataset.g) : shut.add(box.dataset.g);
  }

  // buka/tutup satu kategori; alat yang sedang dipakai dilepas
  function openCat(next) {
    finishing(); cat = next; tool = 'pilih'; place = null; q('.q').value = ''; palette(); draw();
  }

  // benda saling menempel: sejajar dengan tetangganya, merapat ke dinding. Tahan Alt untuk bebas.
  const SNAP = .25, ON_WALL = ['saklar', 'saklar2', 'saklar3', 'stopkontak6', 'stopkontak16', 'db', 'panel', 'lampu_dinding', 'ac', 'exhaust'];
  let guides = null;
  function snap(o, x, y, skip = []) {
    const others = k => onFloor(k).filter(n => n !== o && !skip.includes(n));
    const span = (f, axis) => { const [, w, h] = FURNITURE[f.type] || FURNITURE.meja, turned = num(f.rot) % 180 !== 0; return (axis === 'x') !== turned ? w : h; };
    const axis = (a, size, value) => {
      const rooms = others('rooms'), walls = rooms.flatMap(r => [num(r[a]), num(r[a]) + num(r[size])]);
      let offsets = [0], targets;
      if (o.type) { // perabot: tepinya merapat ke muka dinding atau perabot lain
        const half = span(o, a) / 2; offsets = [-half, 0, half];
        targets = [...rooms.flatMap(r => [num(r[a]) + .1, num(r[a]) + num(r[size]) - .1]),
          ...others('furniture').flatMap(f => [num(f[a]) - span(f, a) / 2, num(f[a]), num(f[a]) + span(f, a) / 2])];
      } else if (o.symbol) { // simbol: segaris dengan simbol lain dan tengah ruang
        targets = [...others('items').map(i => num(i[a])), ...rooms.map(r => num(r[a]) + num(r[size]) / 2), ...(ON_WALL.includes(o.symbol) ? walls : [])];
      } else { offsets = [0, num(o[size])]; targets = walls; } // ruang: dinding bertemu dinding
      let best = { v: value, line: null, d: SNAP };
      for (const off of offsets) for (const t of targets) { const d = Math.abs(t - value - off); if (d < best.d) best = { v: +(t - off).toFixed(3), line: t, d }; }
      return best;
    };
    const h = axis('x', 'w', x), v = axis('y', 'h', y);
    guides = { x: h.line, y: v.line };
    return { x: h.v, y: v.v };
  }
  const guideLines = () => !guides ? '' : `<g pointer-events="none" stroke="#ea580c" stroke-width=".025" stroke-dasharray=".12 .08">${guides.x == null ? '' : `<path d="M${guides.x} -500V500"/>`}${guides.y == null ? '' : `<path d="M-500 ${guides.y}H500"/>`}</g>`;

  // tempel pintu/jendela ke dinding terdekat
  const snapWall = p => {
    let best;
    for (const r of onFloor('rooms')) for (const [x1, y1, x2, y2] of [[r.x, r.y, r.x + r.w, r.y], [r.x, r.y + r.h, r.x + r.w, r.y + r.h], [r.x, r.y, r.x, r.y + r.h], [r.x + r.w, r.y, r.x + r.w, r.y + r.h]].map(a => a.map(num))) {
      const x = Math.min(Math.max(p.x, x1), x2), y = Math.min(Math.max(p.y, y1), y2), dist = Math.hypot(p.x - x, p.y - y);
      if (!best || dist < best.d) best = { x: r2(x), y: r2(y), d: dist, rot: y1 === y2 ? (y1 === num(r.y) ? 180 : 0) : (x1 === num(r.x) ? 90 : 270) };
    }
    return best;
  };
  function addOpening(kind, p) {
    const w = snapWall(p); if (!w) return popup('Gambar ruang dulu, baru taruh pintu atau jendela.');
    push(); sel = { ...here(), kind, x: w.x, y: w.y, rot: w.rot, w: kind === 'pintu' ? .9 : 1.2 }; data.openings.push(sel); draw();
  }

  function add(key, p) {
    const [kind, id] = [key[0], key.slice(2)];
    if (kind === 'o') return addOpening(id, p);
    // benda baru jangan langsung tersembunyi oleh tampilan yang dipilih
    const smart = kind === 's' ? SYMBOLS[id].g === 'Smart home' : kind === 'p' && SYMBOLS[guessSymbol(bySku[id])].g === 'Smart home';
    if ((kind === 'f' && preset !== 'lengkap') || (preset === 'iot' && !smart && kind !== 'r')) { preset = kind === 'f' ? 'lengkap' : 'ikon'; q('.preset').value = preset; }
    push();
    if (kind === 'r') {
      const [, w, h] = ROOMS[id];
      sel = { ...here(), name: 'Ruang ' + (data.rooms.length + 1), x: r2(p.x - w / 2), y: r2(p.y - h / 2), w, h };
      Object.assign(sel, snap(sel, sel.x, sel.y)); guides = null; data.rooms.push(sel); return draw();
    }
    if (kind === 'f') { sel = { ...here(), type: id, ...p, rot: 0 }; data.furniture.push(sel); }
    else {
      // simbol baru mengikuti barang yang sudah dipakai simbol sejenis
      const sku = kind === 'p' ? id : data.items.find(i => i.symbol === id && i.sku)?.sku;
      sel = { ...here(), symbol: kind === 's' ? id : guessSymbol(bySku[id]), ...(sku && { sku }), ...p, room: roomAt(p.x, p.y)?.name || '', rot: 0 };
      data.items.push(sel);
    }
    Object.assign(sel, snap(sel, sel.x, sel.y)); guides = null;
    if (sel.symbol) sel.room = roomAt(sel.x, sel.y)?.name || '';
    draw();
  }

  // ---- 2D ----
  function sheet() {
    const vis = shown();
    const e = extent(), m = 1.2, legendW = Math.max(3.6, e.w * .3), fs = Math.max(.16, e.w / 75);
    const used = [...new Set(vis.items.map(symbolFor).filter(Boolean))];
    const rows = [...used.map(k => [k, SYMBOLS[k].name, vis.items.filter(i => i.symbol === k).length]), ...Object.entries(WIRES).filter(([t]) => vis.wires.some(w => w.type === t)).map(([t, v]) => ['wire:' + t, v[0], len(wireLength(t, vis.wires))])];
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

  // isi satu lantai; data-* memakai nomor urut di data asli supaya bisa dipilih
  function plan(vis, fs) {
    const rect = (r, extra) => `<rect x="${num(r.x)}" y="${num(r.y)}" width="${num(r.w)}" height="${num(r.h)}" ${extra}/>`;
    const hi = o => o === sel ? '#ea580c' : null;
    const at = (k, o) => data[k].indexOf(o);
    const furniture = vis.furniture.map(f => {
      const [name, w, h] = FURNITURE[f.type] || FURNITURE.meja;
      const steps = f.type === 'tangga' ? Array.from({ length: 11 }, (_, i) => `<path d="M${-w / 2} ${-h / 2 + (i + 1) * h / 12}H${w / 2}"/>`).join('') : f.type === 'lift' ? `<path d="M${-w / 2} ${-h / 2}L${w / 2} ${h / 2}M${w / 2} ${-h / 2}L${-w / 2} ${h / 2}"/>` : '';
      return `<g data-f="${at('furniture', f)}" transform="translate(${num(f.x)} ${num(f.y)}) rotate(${num(f.rot)})" fill="#efe6d6" stroke="${hi(f) || '#8a7a5c'}" stroke-width=".025"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx=".06"/>${steps}<text y="${fs * .3}" font-size="${fs * .7}" text-anchor="middle" fill="#6b5d43" stroke="none">${name}</text></g>`;
    }).join('');
    const openings = vis.openings.map(o => {
      const w = num(o.w), col = hi(o) || '#222';
      const door = `<rect x="${-w / 2}" y="-.1" width="${w}" height=".2" fill="#fff" stroke="none"/><path d="M${-w / 2} 0V${-w}" /><path d="M${-w / 2} ${-w}A${w} ${w} 0 0 1 ${w / 2} 0" stroke-dasharray=".08 .06" fill="none"/>`;
      const win = `<rect x="${-w / 2}" y="-.09" width="${w}" height=".18" fill="#fff"/><path d="M${-w / 2} 0H${w / 2}" stroke="#2563eb"/>`;
      return `<g data-o="${at('openings', o)}" transform="translate(${num(o.x)} ${num(o.y)}) rotate(${num(o.rot)})" stroke="${col}" stroke-width=".03">${o.kind === 'pintu' ? door : win}</g>`;
    }).join('');
    const drawing = wire ? [wire] : [];
    const wires = [...vis.wires, ...drawing].map(w =>
      `<polyline data-w="${at('wires', w)}" points="${w.points.map(p => `${num(p[0])},${num(p[1])}`).join(' ')}" fill="none" stroke="${hi(w) || WIRES[w.type]?.[1] || '#555'}" stroke-width=".035" stroke-linejoin="round"/>`).join('');
    const symbols = vis.items.map(i => {
      const def = SYMBOLS[i.symbol] || SYMBOLS.downlight;
      return `<g data-i="${at('items', i)}" transform="translate(${num(i.x)} ${num(i.y)})" color="${hi(i) || def.color}" stroke="${hi(i) || def.color}" fill="#fff" stroke-width=".14">
        <circle r=".3" fill="transparent" stroke="none"/><g transform="rotate(${num(i.rot)}) scale(.14)">${def.d}</g></g>`;
    }).join('');
    const rooms = vis.rooms.map(r => `<g data-r="${at('rooms', r)}">${rect(r, `fill="#faf7f0" fill-opacity=".72" stroke="${hi(r) || '#2b2b2b'}" stroke-width=".16"`)}</g>`).join('');
    const names = vis.rooms.map(r => `<g pointer-events="none" text-anchor="middle"><text x="${num(r.x) + r.w / 2}" y="${num(r.y) + r.h / 2}" font-size="${fs * 1.1}" font-weight="700">${esc(String(r.name).toUpperCase())}</text><text x="${num(r.x) + r.w / 2}" y="${num(r.y) + r.h / 2 + fs * 1.3}" font-size="${fs * .85}">${esc(len(num(r.w)))} × ${esc(len(num(r.h)))}</text></g>`).join('');
    return `${rooms}${furniture}${openings}${names}${wires}${symbols}`;
  }

  let patterns = 0;
  function svg2d(paper = false) {
    const s = sheet(), { e, fs } = s;
    const gap = 2, many = floorCount();
    const step = data.unit === 'ft' ? .3048 : .5, major = data.unit === 'ft' ? 5 : 2, gid = 'kisi' + (++patterns);
    const cell = (n, w, color) => `<path d="M${n} 0H0V${n}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
    const grid = `<defs><pattern id="${gid}" width="${step * major}" height="${step * major}" patternUnits="userSpaceOnUse">
      ${Array.from({ length: major - 1 }, (_, i) => `<path d="M${(i + 1) * step} 0V${step * major}M0 ${(i + 1) * step}H${step * major}" fill="none" stroke="#d9d5ce" stroke-width=".014"/>`).join('')}
      ${cell(step * major, .032, '#c2bdb4')}</pattern></defs>`;
    box ??= all ? { x: e.x - gap / 2, y: e.y - gap, w: many * (e.w + gap), h: e.h + gap * 1.5 } : { ...s.vb };
    const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.x} ${box.y} ${box.w} ${box.h}" font-family="system-ui,sans-serif" fill="#111">
      ${grid}<rect x="-500" y="-500" width="1000" height="1000" fill="${paper ? '#fff' : '#f4f2ef'}"/>
      <rect x="-500" y="-500" width="1000" height="1000" fill="url(#${gid})"/>`;
    // semua lantai berjajar; klik salah satu untuk mengeditnya
    if (all) return head + floors().map((f, i) => `<g data-floor="${f}" transform="translate(${i * (e.w + gap)} 0)"><rect x="${e.x - .3}" y="${e.y - .3}" width="${e.w + .6}" height="${e.h + .6}" fill="transparent"/>${plan(shown(f), fs)}<text x="${e.x + e.w / 2}" y="${e.y - .8}" font-size="${fs * 2}" font-weight="700" text-anchor="middle">Lantai ${f}</text></g>`).join('') + '</svg>';
    // lantai di bawahnya digambar samar sebagai patokan
    const below = floor > 1 && !paper ? `<g pointer-events="none" fill="none" stroke="#8b8b8b" stroke-width=".06" stroke-dasharray=".2 .14">${onFloor('rooms', floor - 1).map(r => `<rect x="${num(r.x)}" y="${num(r.y)}" width="${num(r.w)}" height="${num(r.h)}"/>`).join('')}</g>` : '';
    const legend = `<g transform="translate(${s.lx} ${e.y})"><rect width="${s.legendW}" height="${s.rh * (s.rows.length + 1.5)}" fill="#fff" stroke="#222" stroke-width=".025"/>
      <text x="${s.legendW / 2}" y="${s.rh * .75}" font-size="${fs * 1.2}" font-weight="700" text-anchor="middle">LEGENDA</text>
      ${s.rows.map(([k, name, qty], i) => {
        const mark = k.startsWith('wire:') ? `<path d="M.15 0H.75" stroke="${WIRES[k.slice(5)][1]}" stroke-width=".05"/>` : `<g transform="translate(.45 0) scale(${fs * .55})" fill="none" stroke="${SYMBOLS[k].color}" color="${SYMBOLS[k].color}" stroke-width=".18">${SYMBOLS[k].d}</g>`;
        return `<g transform="translate(0 ${s.rh * (i + 1.7)})">${mark}<text x="1" y="${fs * .35}" font-size="${fs}">${esc(name)}</text><text x="${s.legendW - .2}" y="${fs * .35}" font-size="${fs}" text-anchor="end">${esc(qty)}</text></g>`;
      }).join('')}</g>`;
    const info = [['PROYEK', design.name], ['CUSTOMER', design.customer || '-'], ['GAMBAR', 'Denah listrik & smart home'], ['REVISI', design.rev], ['TANGGAL', new Date().toLocaleDateString('id-ID')]];
    const title = `<g transform="translate(${s.lx} ${s.titleY})"><rect width="${s.legendW}" height="${s.rh * 6.4}" fill="#fff" stroke="#222" stroke-width=".025"/>
      ${info.map(([k, v], i) => `<text x=".2" y="${s.rh * (i * 1.2 + .7)}" font-size="${fs * .75}" fill="#666">${k}</text><text x="${s.legendW - .2}" y="${s.rh * (i * 1.2 + .7)}" font-size="${fs}" text-anchor="end">${esc(v)}</text>`).join('')}</g>`;
    const dims = onFloor('rooms').length ? dimension(e.x, e.y - .55, e.x + e.w, e.y - .55, len(e.w), fs) + dimension(e.x - .55, e.y, e.x - .55, e.y + e.h, len(e.h), fs) : '';
    return head + below + plan(shown(), fs) + dims + legend + title + (paper ? '' : guideLines()) + '</svg>';
  }

  const pos = ev => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(q('.canvas svg').getScreenCTM().inverse()); return { x: r2(p.x), y: r2(p.y) }; };
  function zoomBy(k, p) {
    if (view === '3d') { cam.zoom = Math.min(6, Math.max(.3, cam.zoom / k)); return view3?.render(); }
    p ??= { x: box.x + box.w / 2, y: box.y + box.h / 2 };
    box = { x: p.x - (p.x - box.x) * k, y: p.y - (p.y - box.y) * k, w: box.w * k, h: box.h * k };
    q('.canvas svg').setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`);
  }

  function bind2d() {
    const svg = q('.canvas svg');
    const drag = (move, up) => {
      const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', stop); up?.(); };
      addEventListener('pointermove', move); addEventListener('pointerup', stop);
    };
    svg.onwheel = ev => { ev.preventDefault(); zoomBy(ev.deltaY > 0 ? 1.1 : .9, pos(ev)); };
    svg.ondblclick = () => finishWire();
    svg.onpointerdown = ev => {
      if (ev.button) return;
      if (all) { const g = ev.target.closest('[data-floor]'); if (g) setFloor(+g.dataset.floor); return; }
      const p = pos(ev);
      // klik benda yang sudah ada = pegang dan geser; menaruh baru hanya sekali (Shift untuk berkali-kali)
      const held = ev.target.closest('[data-i],[data-f],[data-o]');
      const once = () => { if (!ev.shiftKey) { place = null; tool = 'pilih'; palette(); draw(); } };
      if (place) { if (!held) { add(place, p); return once(); } place = null; palette(); }
      if (tool === 'pintu' || tool === 'jendela') { if (!held) { addOpening(tool, p); return once(); } tool = 'pilih'; }
      if (tool === 'lampu' || tool === 'daya') {
        const near = shown().items.find(i => Math.hypot(i.x - p.x, i.y - p.y) < .25);
        const pt = near ? [num(near.x), num(near.y)] : [p.x, p.y];
        wire ??= { ...here(), type: tool, points: [] };
        const last = wire.points.at(-1);
        if (!last || last[0] !== pt[0] || last[1] !== pt[1]) wire.points.push(pt);
        return draw();
      }
      if (tool === 'ruang') {
        push();
        const r = { ...here(), name: 'Ruang ' + (data.rooms.length + 1), x: p.x, y: p.y, w: 0, h: 0 };
        data.rooms.push(r); sel = r;
        if (!ev.altKey) Object.assign(p, snap(r, p.x, p.y));
        return drag(mv => { const b = pos(mv); if (!mv.altKey) Object.assign(b, snap({ ...here(), w: 0, h: 0 }, b.x, b.y, [r])); Object.assign(r, { x: Math.min(p.x, b.x), y: Math.min(p.y, b.y), w: r2(Math.abs(b.x - p.x)), h: r2(Math.abs(b.y - p.y)) }); q('.canvas').innerHTML = svg2d(); },
          () => { guides = null; if (r.w < .5 || r.h < .5) { data.rooms.splice(data.rooms.indexOf(r), 1); sel = null; history.pop(); } draw(); });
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
      const inside = isRoom ? [...onFloor('items'), ...onFloor('furniture'), ...onFloor('openings')].filter(i => inRoom(i.x, i.y)).map(i => [i, i.x, i.y]) : [];
      const points = isRoom ? onFloor('wires').flatMap(w => w.points).filter(pt => inRoom(pt[0], pt[1])).map(pt => [pt, pt[0], pt[1]]) : [];
      let moved = false;
      drag(mv => {
        const n = pos(mv), dx = n.x - p.x, dy = n.y - p.y;
        if (!moved && !dx && !dy) return;
        if (!moved) { push(); moved = true; }
        obj.x = r2(orig.x + dx); obj.y = r2(orig.y + dy);
        guides = null;
        if (!obj.kind && !mv.altKey) Object.assign(obj, snap(obj, obj.x, obj.y, inside.map(i => i[0])));
        const sx = obj.x - orig.x, sy = obj.y - orig.y; // isi ruang ikut pergeseran setelah menempel
        for (const [i, x, y] of inside) { i.x = r2(x + sx); i.y = r2(y + sy); }
        for (const [pt, x, y] of points) { pt[0] = r2(x + sx); pt[1] = r2(y + sy); }
        if (obj.symbol) obj.room = roomAt(obj.x, obj.y)?.name || '';
        if (obj.kind) Object.assign(obj, (({ x, y, rot }) => ({ x, y, rot }))(snapWall(obj)));
        q('.canvas').innerHTML = svg2d();
      }, () => { guides = null; draw(); });
    };
  }

  function finishWire() {
    if (wire?.points.length > 1) { push(); data.wires.push(wire); }
    wire = null; draw();
  }

  // ---- 3D: lihat view3d.js. Seret untuk memutar dan memiringkan. ----
  let view3 = null;
  function draw3d() {
    view3 ??= createView(cam, k => zoomBy(k), grab3d);
    q('.canvas').replaceChildren(view3.el);
    render3d(); props();
  }
  const render3d = () => view3.show(scene(all ? floors().map(f => ({ ...shown(f), title: 'Lantai ' + f })) : [shown()], { symbols: SYMBOLS, sizes: FURNITURE, wireStyle: WIRES, step: data.unit === 'ft' ? .3048 * 3 : 1 }));
  // di 3D: kalau yang dipegang benda, geser bendanya; kalau bukan, putar kamera
  function grab3d(ev) {
    if (all) return null;
    let best;
    for (const o of [...shown().items, ...shown().furniture]) {
      const z = o.symbol ? (SYMBOLS[o.symbol] || SYMBOLS.downlight).z : (FURNITURE[o.type] || FURNITURE.meja)[3] / 2;
      const at = view3.screenPos([num(o.x), z, num(o.y)], ev), reach = o.symbol ? 14 : 24;
      if (at !== null && at < reach && (!best || at < best.at)) best = { o, z, at };
    }
    if (!best) return null;
    const { o, z } = best, start = view3.floorPos(ev, z), orig = { x: num(o.x), y: num(o.y) };
    if (!start) return null;
    sel = o; props();
    let moved = false;
    return {
      move(mv) {
        const p = view3.floorPos(mv, z); if (!p) return;
        if (!moved) { push(); moved = true; }
        o.x = r2(orig.x + p.x - start.x); o.y = r2(orig.y + p.y - start.y);
        if (!mv.altKey) Object.assign(o, snap(o, o.x, o.y));
        guides = null;
        if (o.symbol) o.room = roomAt(o.x, o.y)?.name || '';
        render3d();
      },
      up: () => draw(),
    };
  }
  const floorPos = ev => { const p = view3?.floorPos(ev); return p && { x: r2(p.x), y: r2(p.y) }; };

  // ---- panel kanan ----
  function props() {
    const p = q('.props');
    if (!sel) return void (p.innerHTML = '');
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
  const listOf = o => LISTS.map(k => data[k]).find(a => a.includes(o));
  q('.props').onchange = ev => {
    const k = ev.target.dataset.k, v = ev.target.value; if (!k || !sel) return;
    push();
    if (k === 'sku') { if (v) sel.sku = v; else delete sel.sku; }
    else if (k === 'name') { for (const i of data.items) if (roomAt(i.x, i.y, floorOf(i)) === sel) i.room = v; sel.name = v; }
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
    q('.need').innerHTML = `${dirty ? '<small class="menipis">belum disimpan</small>' : ''}
      ${(r?.warnings || []).map(w => `<div class="warn">${esc(w)}</div>`).join('')}
      ${Object.keys(noSku).length ? `<div class="warn">Belum dipilih barangnya: ${Object.entries(noSku).map(([k, n]) => `${n} ${esc(SYMBOLS[k]?.name || k)}`).join(', ')}</div>` : ''}
      <table class="mini">${bySum.map(x => `<tr><td>${fmt(x.qty)}×</td><td>${esc(x.name)}</td><td class="num">${rp(x.total)}</td></tr>`).join('')}</table>
      <p><b>Total barang ${rp(r?.total || 0)}</b></p>
      ${Object.entries(WIRES).map(([t, [name]]) => data.wires.some(w => w.type === t) ? `<p>${name}: ${len(wireLength(t))}</p>` : '').join('')}`;
  }

  function setFloor(f) {
    finishing(); if (all) cam.pitch = .9; floor = f; all = false; sel = null; box = null; draw();
  }
  const finishing = () => { if (wire?.points.length > 1) { push(); data.wires.push(wire); } wire = null; };
  function draw() {
    floor = Math.min(floor, floorCount());
    q('.floors').innerHTML = floors().map(f => `<button data-floor="${f}" class="${!all && f === floor ? 'on' : ''}">Lantai ${f}</button>`).join('')
      + (floorCount() > 1 ? `<button data-floor="all" class="${all ? 'on' : ''}">Semua lantai</button>` : '')
      + '<button data-act="addfloor" title="Tambah lantai" aria-label="Tambah lantai">+</button>'
      + (floorCount() > 1 && !LISTS.some(k => onFloor(k, floorCount()).length) ? '<button data-act="delfloor" title="Hapus lantai kosong teratas" aria-label="Hapus lantai kosong teratas">−</button>' : '');
    const press = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); };
    for (const b of el.querySelectorAll('[data-cat]')) press(b, b.dataset.cat === cat);
    for (const b of el.querySelectorAll('[data-view]')) press(b, b.dataset.view === view);
    for (const b of el.querySelectorAll('[data-unit]')) press(b, b.dataset.unit === data.unit);
    const open = !q('.fp').classList.contains('closed'), fold = q('.fp-fold'), label = open ? 'Sembunyikan panel' : 'Tampilkan panel';
    fold.textContent = open ? '›' : '‹'; fold.title = label; fold.setAttribute('aria-label', label); fold.setAttribute('aria-expanded', open);
    if (view === '2d') { q('.canvas').innerHTML = svg2d(); bind2d(); } else draw3d();
    props(); need().catch(err => (q('.need').textContent = err.message));
  }

  const file = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href); };
  const fullSheet = () => { const keep = [box, sel, view]; box = null; sel = null; const out = svg2d(true); [box, sel, view] = keep; return out; };
  async function persist() { await save(); dirty = false; draw(); }

  q('.fp').onclick = async ev => {
    const b = ev.target.closest('button[data-cat], button[data-act], button[data-view], button[data-unit], button[data-floor]');
    if (!b) return;
    const { cat: c, act, view: v, unit, floor: lv } = b.dataset;
    try {
      if (lv === 'all') { finishing(); all = true; cam.pitch = .55; sel = null; place = null; tool = 'pilih'; box = null; palette(); draw(); }
      else if (lv) setFloor(+lv);
      else if (act === 'addfloor') { finishing(); push(); data.floors = floorCount() + 1; setFloor(data.floors); }
      else if (act === 'delfloor') { push(); data.floors = floorCount() - 1; setFloor(Math.min(floor, data.floors)); }
      else if (c) openCat(cat === c ? null : c);
      else if (v) { if (wire) finishWire(); view = v; draw(); }
      else if (unit) { if (unit !== data.unit) { data.unit = unit; dirty = true; } draw(); }
      else if (act === 'undo') { if (wire) wire = null; else travel(history, future); sel = null; draw(); }
      else if (act === 'redo') { travel(future, history); draw(); }
      else if (act === 'in' || act === 'out') zoomBy(act === 'in' ? .8 : 1.25);
      else if (act === 'fit') { box = null; Object.assign(cam, { yaw: .45, pitch: .9, zoom: 1 }); draw(); }
      else if (act === 'lib') openCat(null);
      else if (act === 'side') {
        const open = !q('.fp').classList.toggle('closed');
        try { localStorage.setItem('vc_fp_side', open ? 'buka' : 'tutup'); } catch { /* penyimpanan diblokir */ }
        draw();
      }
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
  q('.lib').ondragstart = ev => { ev.dataTransfer.setData('text/plain', ev.target.closest('[data-key]').dataset.key); ev.dataTransfer.effectAllowed = 'copy'; };
  const stage = q('.fp-stage');
  stage.ondragover = ev => { ev.preventDefault(); stage.classList.add('drop'); };
  stage.ondragleave = ev => { if (!stage.contains(ev.relatedTarget)) stage.classList.remove('drop'); };
  stage.ondrop = ev => {
    ev.preventDefault(); stage.classList.remove('drop');
    const key = ev.dataTransfer.getData('text/plain');
    if (all) return popup('Pilih satu lantai dulu.');
    const p = view === '2d' ? pos(ev) : floorPos(ev);
    if (p && /^[spfro]:/.test(key)) add(key, p);
  };
  const resize = () => { if (!el.isConnected) return removeEventListener('resize', resize); if (view === '3d') view3?.render(); };
  addEventListener('resize', resize);
  q('.lib').onclick = ev => { const k = ev.target.closest('[data-key]')?.dataset.key; if (!k) return;
    finishing();
    if (k[0] === 't') { tool = tool === k.slice(2) ? 'pilih' : k.slice(2); place = null; if (tool === 'lampu' || tool === 'daya') { preset = 'lengkap'; q('.preset').value = preset; } }
    else { place = place === k ? null : k; tool = 'pilih'; }
    view = '2d'; if (all) { all = false; box = null; } palette(); draw(); };
  q('.preset').onchange = ev => { finishing(); preset = ev.target.value; sel = null; draw(); };
  const keys = ev => {
    if (!el.isConnected) return removeEventListener('keydown', keys);
    if (/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)) return;
    const z = (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase();
    if (z === 'z' || z === 'y') { ev.preventDefault(); wire = null; if (z === 'y' || ev.shiftKey) travel(future, history); else travel(history, future); draw(); }
    else if (ev.key === 'Escape') { place = null; wire = null; sel = null; tool = 'pilih'; palette(); draw(); }
    else if (ev.key === 'Enter' && wire) finishWire();
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && sel) { ev.preventDefault(); push(); const list = listOf(sel); list.splice(list.indexOf(sel), 1); sel = null; draw(); }
  };
  addEventListener('keydown', keys);
  palette(); draw();
}
