// Maket 3D kawasan gudang di dashboard, memakai penggambar WebGL yang sama dengan denah (tanpa pustaka).
// Gudang berjajar di tepi satu jalan raya; truk berkeliling di antaranya. Kartu di atas tiap gudang berisi
// stok dan nilai. Tinggi gedung dan jumlah palet mengikuti jumlah unit; gudang kosong tanpa palet.
import { createView } from '../editor/view3d.js';
import { esc, fmt, rp } from '../domain/format.js';
import { warehouseTotals } from '../domain/stock.js';

const rgb = (hex, a = 1) => [...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), a];
const SUN = [.35, .85, .4], YAW = .38, PITCH = .7, GAP = 42, LANE = [24.5, 30.5], TURN = (LANE[1] - LANE[0]) / 2;

// pembentuk benda: `place` memindahkan titik lokal ke kawasan
function builder(out, place = p => p) {
  const quad = (pts, color, list = out, flat = false) => {
    const w = pts.map(place), [a, b, c] = w, u = b.map((v, i) => v - a[i]), v = c.map((x, i) => x - a[i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const light = flat ? 1 : .7 + .3 * Math.abs(n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]) / (Math.hypot(...n) || 1);
    for (const k of [0, 1, 2, 0, 2, 3]) list.push(...w[k], 0, 0, color[0] * light, color[1] * light, color[2] * light, color[3]);
  };
  const box = (x0, x1, y0, y1, z0, z1, hex) => {
    const c = rgb(hex);
    quad([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], c);
    quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c);
    quad([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], c);
    quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], c);
    quad([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], c);
  };
  const flat = (x0, x1, z0, z1, y, hex) => quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], rgb(hex), out, true);
  return { quad, box, flat };
}

// truk menghadap +z, titik tengah di tengah badan
function truck({ quad, box }, accent) {
  const wheel = (x0, x1, z, r = .85) => {
    const at = (x, k) => [x, r + r * Math.sin(k), z + r * Math.cos(k)];
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, b = a + Math.PI / 4;
      quad([at(x0, a), at(x1, a), at(x1, b), at(x0, b)], rgb('#20242f'));
      for (const x of [x0, x1]) quad([[x, r, z], at(x, a), at(x, b), [x, r, z]], rgb('#4a5164'));
    }
  };
  box(-1.1, 1.1, .9, 1.4, -6.6, 6.4, '#343a4a');
  box(-1.7, 1.7, 1.4, 4.9, -7, 2.4, '#ffffff');
  for (const x of [-1.73, 1.7]) box(x, x + .03, 2.3, 3.1, -6.8, 2.2, accent);
  box(-1.6, 1.6, 1.2, 4.2, 3, 6.6, accent);
  box(-1.45, 1.45, 2.6, 3.8, 6.6, 6.66, '#27324a');
  for (const x of [-1.63, 1.6]) box(x, x + .03, 2.6, 3.8, 4.6, 6.2, '#27324a');
  for (const z of [-5.6, -3.8, 1.4, 5.2]) { wheel(-1.85, -1.15, z); wheel(1.15, 1.85, z); }
}

// lintasan berbentuk lonjong: lajur depan ke kanan, putar balik, lajur dalam ke kiri
export function road(from, to, s) {
  const straight = to - from, arc = Math.PI * TURN, total = 2 * (straight + arc), mid = (LANE[0] + LANE[1]) / 2;
  let d = ((s % total) + total) % total;
  if (d < straight) return { x: from + d, z: LANE[1], dir: Math.PI / 2, total };
  d -= straight;
  if (d < arc) { const a = d / TURN; return { x: to + TURN * Math.sin(a), z: mid + TURN * Math.cos(a), dir: Math.PI / 2 + a, total }; }
  d -= arc;
  if (d < straight) return { x: to - d, z: LANE[0], dir: -Math.PI / 2, total };
  const a = (d - straight) / TURN;
  return { x: from - TURN * Math.sin(a), z: mid - TURN * Math.cos(a), dir: -Math.PI / 2 + a, total };
}

export function warehouseScene(data) {
  const plain = [], glass = [], labels = [];
  const max = Math.max(1, ...data.map(d => d.unit)), totalValue = data.reduce((t, d) => t + (d.nilai || 0), 0);
  const x0 = -GAP / 2, x1 = (data.length - .5) * GAP;
  const ground = builder(plain);
  const shadow = (a, b, c, e) => builder(glass).quad([[a, .12, c], [b, .12, c], [b, .12, e], [a, .12, e]], [.1, .14, .25, .14], glass, true);
  const ball = (x, y, z, r, hex) => {
    const at = (i, j) => { const a = j * Math.PI / 6, b = i * Math.PI / 4; return [x + r * Math.sin(a) * Math.cos(b), y + r * Math.cos(a), z + r * Math.sin(a) * Math.sin(b)]; };
    for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) ground.quad([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], rgb(hex));
  };
  const tree = (x, z) => {
    shadow(x - 1, x + 2, z - 1, z + 1.6);
    ground.box(x - .25, x + .25, 0, 2, z - .25, z + .25, '#8a6a4a');
    ball(x, 3.2, z, 1.6, '#7fa650'); ball(x, 4.5, z, 1.1, '#97bd63');
  };

  // tanah, jalan raya, marka, dan bundaran putar balik
  ground.box(x0 - 8, x1 + 8, -2, 0, -20, 38, '#dde2ea');
  ground.flat(x0 - 6, x1 + 6, 21, 34, .03, '#5b6275');
  ground.flat(x0 - 6, x1 + 6, 20.2, 21, .04, '#f2f4f8'); ground.flat(x0 - 6, x1 + 6, 34, 34.8, .04, '#f2f4f8');
  for (let x = x0 - 3; x < x1 + 2; x += 6) ground.flat(x, x + 3, 27.35, 27.65, .05, '#ffffff');
  for (let x = x0; x <= x1; x += GAP) { tree(x, -13); tree(x, -5); tree(x, 3); }

  data.forEach((d, i) => {
    const cx = i * GAP, share = d.unit / max, h = 6 + 3 * share, ridge = h + 2.6;
    const { quad, box, flat } = builder(plain, ([x, y, z]) => [x + cx, y, z]);
    flat(-16, 16, 6, 20.2, .02, '#c9ced9');                    // halaman bongkar muat
    for (const x of [-14.5, -8.5, -2.5]) flat(x, x + .25, 7, 15, .06, '#eab53a');
    shadow(cx - 14, cx + 16, -13, 7.2);
    box(-14, 14, 0, h, -13, 5, '#f4f5f8');
    box(-14.1, 14.1, 0, .7, -13.1, 5.1, '#8b93a7');
    box(-14.1, 14.1, h - .9, h - .3, -13.1, 5.1, '#4f6ef7');    // garis warna di bawah atap
    for (const side of [-1, 1]) quad([[-14.5, h, -4 + side * 9.5], [14.5, h, -4 + side * 9.5], [14.5, ridge, -4], [-14.5, ridge, -4]], rgb(side > 0 ? '#ffffff' : '#eef0f4'));
    for (const x of [-14, 14]) quad([[x, h, -13], [x, h, 5], [x, ridge, -4], [x, ridge, -4]], rgb('#e3e6ed'));
    for (const x of [-9, -3, 3, 9]) box(x - 1.2, x + 1.2, ridge - .5, ridge + .5, -5, -3, '#c5cbd7');
    for (const x of [-12.5, -6.5, -.5]) {
      box(x - .4, x + 4.4, 0, 4.8, 5, 5.3, '#aab2c2');
      box(x, x + 4, 0, 4.4, 5.3, 5.36, '#5d6679');
      for (const y of [1.1, 2.2, 3.3]) box(x, x + 4, y, y + .1, 5.36, 5.4, '#7b8498');
    }
    box(6, 12.5, 0, 4.2, 5, 5.3, '#bfe0f5');                    // kaca kantor
    for (const x of [8.1, 10.3]) box(x, x + .15, 0, 4.2, 5.3, 5.34, '#ffffff');
    // palet tersusun rapi, sebanyak isinya
    const count = d.unit ? Math.max(1, Math.round(6 * share)) : 0;
    for (let k = 0; k < count; k++) {
      const x = 3.5 + (k % 3) * 4, z = 8 + Math.floor(k / 3) * 4.2;
      shadow(cx + x, cx + x + 3, z, z + 3);
      box(x, x + 3, 0, .4, z, z + 3, '#a67c48');
      for (let n = 0; n < 2; n++) box(x + .15, x + 2.85, .45 + n * 1.3, 1.65 + n * 1.3, z + .15, z + 2.85, n ? '#e8c891' : '#d9b276');
    }
    if (d.unit) truck(builder(plain, ([x, y, z]) => [cx - 10.5 + x, y, 13 + z]), '#8b93a7'); // truk sedang muat di dok
    const part = totalValue ? Math.round(100 * (d.nilai || 0) / totalValue) : 0;
    labels.push({ at: [cx, ridge + 3, -4], lines: [String(d.name || d.code).slice(0, 24), `${fmt(d.unit)} unit · ${d.sku ?? 0} SKU`, `${rp(d.nilai || 0)} · ${part}%`] });
  });

  const span = x1 - x0 + 16;
  return { batches: { plain, brick: [], wood: [], tile: [], glass }, grid: [], labels, sky: [.949, .957, .973],
    center: [(x0 + x1) / 2, 2, 8], radius: span / 2,
    need: [span * Math.cos(YAW) + 58 * Math.sin(YAW), (span * Math.sin(YAW) + 58 * Math.cos(YAW)) * Math.sin(PITCH) + 14],
    from: x0 + 2, to: x1 - 2 };
}

// truk yang berjalan, digambar ulang tiap bingkai
export function trucksAt(scene, seconds) {
  const out = [], length = road(scene.from, scene.to, 0).total, count = Math.max(3, Math.round(length / 55));
  for (let n = 0; n < count; n++) {
    const p = road(scene.from, scene.to, seconds * 11 + n * length / count), sin = Math.sin(p.dir), cos = Math.cos(p.dir);
    truck(builder(out, ([x, y, z]) => [p.x + x * cos + z * sin, y, p.z - x * sin + z * cos]), ['#ff7a3d', '#4f6ef7', '#1fa37a'][n % 3]);
  }
  return out;
}

const cam = { yaw: YAW, pitch: PITCH, zoom: 1 };
let view, scene, frame; // satu konteks WebGL dipakai ulang; browser membatasi jumlahnya

// jarak kamera supaya seluruh kawasan muat di bidang gambar, lebar maupun sempit
function fit() {
  const aspect = view.el.clientWidth / (view.el.clientHeight || 1) || 1, size = 2.26 * scene.radius;
  cam.zoom = Math.min(size * Math.max(1, aspect) / scene.need[0], size / (scene.need[1] * Math.min(1, aspect)));
}

export function showWarehouses(host, whs, items) {
  const data = warehouseTotals(whs.slice(0, 5), items);
  host.innerHTML = `<div class="stage"></div><ul class="wh">${data.map(d => `<li><b>${esc(d.name || d.code)}</b><span>${fmt(d.unit)} unit, ${d.sku} SKU</span><span class="aman">${rp(d.nilai)}</span></li>`).join('')}</ul>`;
  if (!view) {
    view = createView(cam, () => {}, () => null);
    const canvas = view.el.querySelector('canvas');
    if (canvas) { canvas.onwheel = null; canvas.style.cssText = 'touch-action:pan-y;cursor:grab'; } // gulir halaman tetap jalan
    new ResizeObserver(() => { if (scene) { fit(); view.render(); } }).observe(view.el);
  }
  host.firstChild.append(view.el);
  Object.assign(cam, { yaw: YAW, pitch: PITCH }); // tiap dibuka kembali ke sudut maket
  scene = warehouseScene(data);
  fit();
  view.show(scene);
  cancelAnimationFrame(frame);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tick = ms => {
    if (!view.el.isConnected) return; // pindah halaman: animasi berhenti
    view.move?.(trucksAt(scene, ms / 1000));
    if (!still) frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
