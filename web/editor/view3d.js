// Tampilan 3D denah dengan WebGL (tanpa pustaka): tembok penuh dengan puncak hitam, bata di sisi luar,
// cat di sisi dalam, lantai kayu/keramik, pintu, jendela, dan perabot. Satuan meter; tinggi = sumbu Y.

const H = 2.8, T = .15; // tinggi dan tebal tembok
const WET = /mandi|bath|toilet|wc|dapur|kitchen|laundry|cuci|powder/i;
const num = v => Number(v) || 0;
const rgb = (hex, a = 1) => [...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), a];

// tekstur digambar sendiri supaya tidak perlu file gambar
function textures() {
  const make = paint => { const c = document.createElement('canvas'); c.width = c.height = 256; paint(c.getContext('2d')); return c; };
  const fill = (g, color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const pick = (list, n) => list[(n * 7 + (n >> 2) * 3) % list.length];
  return {
    plain: make(g => fill(g, '#fff', 0, 0, 256, 256)),
    brick: make(g => { // 1 petak = 1 m
      fill(g, '#9a8d84', 0, 0, 256, 256);
      for (let row = 0; row < 16; row++) for (let col = -1; col < 5; col++) fill(g, pick(['#7b665b', '#6f5b51', '#86705f', '#75625a'], row * 5 + col + 9), col * 64 + (row % 2) * 32 + 2, row * 16 + 2, 60, 13);
    }),
    wood: make(g => {
      for (let row = 0; row < 8; row++) for (let col = -1; col < 3; col++) {
        const x = col * 128 + (row * 53) % 128;
        fill(g, pick(['#b9936b', '#ab8660', '#c29d74', '#b08b66'], row * 3 + col + 5), x, row * 32, 128, 32);
        fill(g, '#8f6d4c', x, row * 32, 1, 32);
      }
      for (let row = 0; row < 8; row++) fill(g, '#8f6d4c', 0, row * 32, 256, 1);
    }),
    tile: make(g => {
      for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) fill(g, pick(['#e4e2dc', '#dedbd4', '#e9e7e2'], row * 4 + col), col * 64, row * 64, 64, 64);
      for (let n = 0; n <= 4; n++) { fill(g, '#c3bfb6', n * 64 - 1, 0, 2, 256); fill(g, '#c3bfb6', 0, n * 64 - 1, 256, 2); }
    }),
  };
}

// ---- bentuk ----
export function scene(levels, { symbols, sizes, wireStyle, step }) {
  const zs = levels.flatMap(l => l.rooms).flatMap(r => [num(r.y), num(r.y) + num(r.h)]);
  const RISE = H + (zs.length ? (Math.max(...zs) - Math.min(...zs)) * .65 : 6); // jarak antar lantai, direnggangkan supaya isinya terlihat
  let base = 0;
  const batches = { plain: [], brick: [], wood: [], tile: [], glass: [] };
  // empat sudut berurutan; uv dalam meter; cahaya sudah dibakar ke warna
  const quad = (tex, pts, uvs, color, light = 1) => {
    const c = [color[0] * light, color[1] * light, color[2] * light, color[3]];
    for (const n of [0, 1, 2, 0, 2, 3]) batches[tex].push(pts[n][0], pts[n][1] + base, pts[n][2], ...uvs[n], ...c);
  };
  // kotak: pusat (x, y) di denah, ukuran w × d, dari z1 ke z2, diputar rot derajat
  const box = (x, y, w, d, z1, z2, color, rot = 0, faces = {}) => {
    const a = rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    const at = (dx, dy, z) => [x + dx * cos - dy * sin, z, y + dx * sin + dy * cos];
    const c = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
    ['back', 'right', 'front', 'left'].forEach((name, i) => {
      const [ax, ay] = c[i], [bx, by] = c[(i + 1) % 4];
      const pts = [at(ax, ay, z1), at(bx, by, z1), at(bx, by, z2), at(ax, ay, z2)];
      const f = faces[name] || {};
      const u = p => Math.abs(p[0] - pts[0][0]) > Math.abs(p[2] - pts[0][2]) || Math.abs(pts[1][0] - pts[0][0]) > Math.abs(pts[1][2] - pts[0][2]) ? p[0] : p[2];
      quad(f.tex || 'plain', pts, pts.map(p => [u(p), -p[1]]), f.color || color, [.8, .72, .94, .86][i]);
    });
    quad(faces.top?.tex || 'plain', c.map(([dx, dy]) => at(dx, dy, z2)), c.map(([dx, dy]) => [dx, dy]), faces.top?.color || color);
  };

  const labels = [];
  for (const [level, { rooms, openings, furniture, items, wires, title }] of levels.entries()) {
  base = level * RISE;
  const inRoom = (x, y) => rooms.some(r => x > num(r.x) && x < num(r.x) + num(r.w) && y > num(r.y) && y < num(r.y) + num(r.h));

  for (const r of rooms) {
    const x = num(r.x), y = num(r.y), w = num(r.w), h = num(r.h), tex = WET.test(r.name) ? 'tile' : 'wood';
    const pts = [[x, .01, y], [x + w, .01, y], [x + w, .01, y + h], [x, .01, y + h]];
    quad(tex, pts, pts.map(p => [p[0] / 1.2, p[2] / 1.2]), rgb('#ffffff'));
  }

  // tembok: sisi ruang digabung per garis supaya dinding bersama tidak dobel
  const lines = new Map();
  for (const r of rooms) {
    const x = num(r.x), y = num(r.y), w = num(r.w), h = num(r.h);
    for (const [flat, at, a, b] of [[true, y, x, x + w], [true, y + h, x, x + w], [false, x, y, y + h], [false, x + w, y, y + h]]) {
      const key = (flat ? 'h' : 'v') + at.toFixed(2);
      (lines.get(key) ?? lines.set(key, { flat, at, spans: [] }).get(key)).spans.push([a, b]);
    }
  }
  const black = rgb('#111111'), paint = rgb('#eceae4'), white = rgb('#f7f6f2'), outer = rgb('#ffffff');
  for (const { flat, at, spans } of lines.values()) {
    const holes = openings.filter(o => Math.abs(num(flat ? o.y : o.x) - at) < .1)
      .map(o => ({ a: num(flat ? o.x : o.y) - num(o.w) / 2, b: num(flat ? o.x : o.y) + num(o.w) / 2, kind: o.kind }));
    const cuts = [...new Set([...spans.flat(), ...holes.flatMap(h => [h.a, h.b])].map(v => +v.toFixed(3)))].sort((p, q) => p - q);
    const covered = m => spans.some(([a, b]) => m > a && m < b);
    for (let n = 0; n + 1 < cuts.length; n++) {
      const a = cuts[n], b = cuts[n + 1], mid = (a + b) / 2;
      if (b - a < .005 || !covered(mid)) continue;
      // ujung bebas diperpanjang setengah tebal supaya sudut tertutup
      const from = a - (covered(a - .01) ? 0 : T / 2), to = b + (covered(b + .01) ? 0 : T / 2);
      const side = s => (flat ? inRoom(mid, at + s * T) : inRoom(at + s * T, mid)) ? { color: paint } : { tex: 'brick', color: outer };
      const faces = flat ? { back: side(-1), front: side(1) } : { left: side(-1), right: side(1) };
      const wall = (z1, z2) => {
        const c = (from + to) / 2, len = to - from;
        box(flat ? c : at, flat ? at : c, flat ? len : T, flat ? T : len, z1, z2, paint, 0, { ...faces, top: { color: z2 === H ? black : white } });
      };
      const hole = holes.find(h => mid > h.a && mid < h.b);
      if (!hole) { wall(0, H); continue; }
      const slab = (z1, z2, thick, color, tex = 'plain') => {
        const c = mid, len = b - a;
        if (tex === 'glass') {
          const p = z => [flat ? [a, z, at] : [at, z, a], flat ? [b, z, at] : [at, z, b]];
          const [p1, p2] = p(z1), [p4, p3] = p(z2);
          quad('glass', [p1, p2, p3, p4], [[0, 0], [0, 0], [0, 0], [0, 0]], color);
        } else box(flat ? c : at, flat ? at : c, flat ? len : thick, flat ? thick : len, z1, z2, color);
      };
      wall(2.1, H);
      if (hole.kind === 'jendela') {
        wall(0, .9);
        slab(.9, 2.1, 0, rgb('#7fb8e8', .35), 'glass');
        for (const z of [.9, 2.04]) slab(z, z + .06, T + .02, white);
      } else {
        slab(0, 2.04, .05, rgb('#7d2430'));
        slab(2.04, 2.1, T + .02, white);
      }
    }
  }

  // perabot
  const wood = rgb('#c9a97e'), dark = rgb('#5d5148'), fabric = rgb('#b9bcc0'), steel = rgb('#d5d8dc');
  for (const f of furniture) {
    const [, w, d, z] = sizes[f.type] || sizes.meja, rot = num(f.rot), a = rot * Math.PI / 180;
    const part = (dx, dy, pw, pd, z1, z2, color) => box(num(f.x) + dx * Math.cos(a) - dy * Math.sin(a), num(f.y) + dx * Math.sin(a) + dy * Math.cos(a), pw, pd, z1, z2, color, rot);
    const legs = top => { for (const sx of [-1, 1]) for (const sy of [-1, 1]) part(sx * (w / 2 - .06), sy * (d / 2 - .06), .06, .06, 0, top, dark); };
    if (f.type === 'sofa') { part(0, 0, w, d, .08, .42, fabric); part(0, -d / 2 + .1, w, .2, .42, z, fabric); for (const s of [-1, 1]) part(s * (w / 2 - .09), .08, .18, d - .16, .42, .62, fabric); }
    else if (f.type === 'kasur') { part(0, 0, w, d, 0, .25, wood); part(0, .03, w - .08, d - .1, .25, z, white); part(0, -d / 2 + .04, w, .08, 0, .95, wood); for (const s of [-1, 1]) part(s * w / 4, -d / 2 + .34, w / 2 - .2, .36, z, z + .1, steel); part(0, d / 5, w - .06, d / 2, z, z + .03, rgb('#8ea6bd')); }
    else if (f.type === 'meja' || f.type === 'meja_makan') { part(0, 0, w, d, z - .06, z, wood); legs(z - .06); }
    else if (f.type === 'kursi') { part(0, 0, w, d, .4, .46, rgb('#e8772e')); part(0, -d / 2 + .04, w, .08, .46, z, rgb('#e8772e')); legs(.4); }
    else if (f.type === 'lemari') { part(0, 0, w, d, 0, z, white); part(0, d / 2 + .006, .02, .012, .1, z - .1, dark); }
    else if (f.type === 'kompor') { part(0, 0, w, d, 0, z - .03, white); part(0, 0, w, d, z - .03, z, steel); for (const s of [-1, 1]) part(s * w / 4, 0, .18, .18, z, z + .02, black); }
    else if (f.type === 'wastafel') { part(0, 0, w, d, 0, z - .1, white); part(0, 0, w, d, z - .1, z, steel); part(0, -d / 2 + .05, .04, .04, z, z + .2, dark); }
    else if (f.type === 'kloset') { part(0, .08, w, d - .2, 0, .4, white); part(0, -d / 2 + .1, w, .2, 0, .75, white); }
    else if (f.type === 'mesin_cuci') { part(0, 0, w, d, 0, z, white); part(0, d / 2 + .006, w * .55, .012, .2, .6, dark); }
    else if (f.type === 'tangga') for (let n = 0; n < 10; n++) part(0, d / 2 - (n + .5) * d / 10, w, d / 10, 0, (n + 1) * z / 10, wood);
    else if (f.type === 'lift') { part(0, 0, w, d, 0, .06, steel); for (const s of [-1, 1]) part(s * (w / 2 - .03), 0, .06, d, 0, z, steel); part(0, -d / 2 + .03, w, .06, 0, z, steel); }
    else part(0, 0, w, d, 0, z, wood);
  }

  // simbol listrik dan kabel
  for (const i of items) {
    const def = symbols[i.symbol] || symbols.downlight;
    box(num(i.x), num(i.y), .13, .13, def.z - .04, def.z + .04, rgb(def.color.length === 4 ? '#' + [...def.color.slice(1)].map(c => c + c).join('') : def.color));
  }
  for (const w of wires) {
    const [, color, z] = wireStyle[w.type] || ['', '#555555', 1];
    w.points.slice(1).forEach((p, n) => {
      const [x1, y1] = w.points[n].map(num), [x2, y2] = p.map(num);
      box((x1 + x2) / 2, (y1 + y2) / 2, Math.hypot(x2 - x1, y2 - y1), .025, z, z + .025, rgb(color), Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI);
    });
  }

  for (const r of rooms) labels.push({ text: String(r.name), at: [num(r.x) + num(r.w) / 2, base + .05, num(r.y) + num(r.h) / 2] });
  if (title && rooms.length) labels.push({ text: title, at: [Math.min(...rooms.map(r => num(r.x))) - .8, base + H / 2, Math.max(...rooms.map(r => num(r.y) + num(r.h)))] });
  }

  const rooms = levels.flatMap(l => l.rooms), top = (levels.length - 1) * RISE;
  const xs = rooms.flatMap(r => [num(r.x), num(r.x) + num(r.w)]), ys = rooms.flatMap(r => [num(r.y), num(r.y) + num(r.h)]);
  const ext = xs.length ? [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] : [0, 0, 10, 8];
  const center = [(ext[0] + ext[2]) / 2, top / 2, (ext[1] + ext[3]) / 2], radius = Math.hypot(ext[2] - ext[0], ext[3] - ext[1]) / 2 + .5 + top / 2;

  // kisi di tanah
  const grid = [], reach = Math.ceil((radius * 3) / step), cx = Math.round(center[0] / step), cy = Math.round(center[2] / step), gray = rgb(document.documentElement.dataset.theme === 'dark' ? '#303036' : '#d6d2cb');
  for (let n = -reach; n <= reach; n++) {
    const x = (cx + n) * step, y = (cy + n) * step;
    for (const p of [[x, (cy - reach) * step], [x, (cy + reach) * step], [(cx - reach) * step, y], [(cx + reach) * step, y]]) grid.push(p[0], 0, p[1], 0, 0, ...gray);
  }
  return { batches, grid, labels, center, radius };
}

// ---- penggambar ----
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const FOV = 32 * Math.PI / 180;

// cam = { yaw, pitch, zoom } milik pemanggil; diubah saat diseret
export function createView(cam, onWheel, grab) {
  const el = document.createElement('div'); el.style.cssText = 'position:absolute;inset:0';
  const cv = document.createElement('canvas'), over = document.createElement('canvas');
  over.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  el.append(cv, over);
  const gl = cv.getContext('webgl', { antialias: true });
  if (!gl) { el.textContent = 'Browser ini tidak mendukung 3D (WebGL).'; return { el, show() {}, render() {}, floorPos: () => null, screenPos: () => null }; }

  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, 'attribute vec3 p;attribute vec2 t;attribute vec4 c;uniform mat4 m;varying vec2 v;varying vec4 k;void main(){v=t;k=c;gl_Position=m*vec4(p,1.);}'));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D s;varying vec2 v;varying vec4 k;void main(){gl_FragColor=texture2D(s,v)*k;}'));
  gl.linkProgram(prog); gl.useProgram(prog);
  const loc = { p: gl.getAttribLocation(prog, 'p'), t: gl.getAttribLocation(prog, 't'), c: gl.getAttribLocation(prog, 'c'), m: gl.getUniformLocation(prog, 'm') };
  const tex = Object.fromEntries(Object.entries(textures()).map(([name, image]) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return [name, t];
  }));
  const buffers = {};
  let data = null;
  const upload = (name, list) => {
    const b = buffers[name] ??= { id: gl.createBuffer() };
    gl.bindBuffer(gl.ARRAY_BUFFER, b.id); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW); b.n = list.length / 9;
  };

  function camera() {
    const W = el.clientWidth || 1, Hpx = el.clientHeight || 1, aspect = W / Hpx;
    const dist = data.radius / Math.sin(FOV / 2) / Math.min(1, aspect) * 1.08 / cam.zoom;
    const eye = [data.center[0] + dist * Math.sin(cam.yaw) * Math.cos(cam.pitch), data.center[1] + dist * Math.sin(cam.pitch), data.center[2] + dist * Math.cos(cam.yaw) * Math.cos(cam.pitch)];
    const f = unit(sub(data.center, eye)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f);
    return { W, Hpx, aspect, eye, f, r, u, dist, k: 1 / Math.tan(FOV / 2) };
  }
  const project = (c, p) => {
    const d = sub(p, c.eye), z = dot(d, c.f);
    return z <= .1 ? null : [(dot(d, c.r) * c.k / c.aspect / z + 1) * c.W / 2, (1 - dot(d, c.u) * c.k / z) * c.Hpx / 2];
  };

  function render() {
    if (!data || !el.clientWidth) return;
    const c = camera(), dpr = devicePixelRatio || 1;
    for (const x of [cv, over]) {
      const w = Math.round(c.W * dpr), h = Math.round(c.Hpx * dpr);
      if (x.width !== w || x.height !== h) { x.width = w; x.height = h; x.style.width = c.W + 'px'; x.style.height = c.Hpx + 'px'; }
    }
    const near = Math.max(.1, c.dist - data.radius * 4), far = c.dist + data.radius * 8;
    const A = (far + near) / (far - near), B = -2 * far * near / (far - near), sx = c.k / c.aspect, sy = c.k;
    const tr = v => -dot(v, c.eye);
    gl.uniformMatrix4fv(loc.m, false, [0, 1, 2].flatMap(i => [sx * c.r[i], sy * c.u[i], A * c.f[i], c.f[i]]).concat([sx * tr(c.r), sy * tr(c.u), A * tr(c.f) + B, tr(c.f)]));
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(...(data.sky || (document.documentElement.dataset.theme === 'dark' ? [.082, .082, .09] : [.945, .937, .918])), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const draw = (name, texture, mode) => {
      const b = buffers[name]; if (!b?.n) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, b.id);
      for (const [a, size, offset] of [[loc.p, 3, 0], [loc.t, 2, 12], [loc.c, 4, 20]]) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, 36, offset); }
      gl.bindTexture(gl.TEXTURE_2D, tex[texture]); gl.drawArrays(mode, 0, b.n);
    };
    gl.disable(gl.DEPTH_TEST); draw('grid', 'plain', gl.LINES);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    for (const name of ['plain', 'brick', 'wood', 'tile']) draw(name, name, gl.TRIANGLES);
    draw('moving', 'plain', gl.TRIANGLES);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    draw('glass', 'plain', gl.TRIANGLES);
    gl.depthMask(true);

    const g = over.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, c.W, c.Hpx);
    g.font = '600 11px system-ui'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = '#ffffffcc'; g.fillStyle = '#222';
    for (const l of data.labels) {
      const p = project(c, l.at);
      if (!p) continue;
      if (l.lines) card(g, l.lines, p, c.W); else { g.strokeText(l.text, ...p); g.fillText(l.text, ...p); }
    }
  }

  // kartu keterangan di atas benda; di bidang sempit hanya judulnya
  function card(g, lines, [x, y], width) {
    const rows = width < 560 ? lines.slice(0, 1) : lines;
    g.save();
    g.font = '600 12px system-ui';
    const w = Math.max(...rows.map(t => g.measureText(t).width)) + 20, h = rows.length * 16 + 10;
    g.fillStyle = '#ffffffee'; g.strokeStyle = '#c9d0dc'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y + 12); g.lineTo(x, y); g.stroke();
    g.beginPath(); g.roundRect(x - w / 2, y - h, w, h, 8); g.fill(); g.stroke();
    rows.forEach((t, i) => {
      g.font = `${i ? 400 : 600} ${i ? 11 : 12}px system-ui`; g.fillStyle = ['#182033', '#5f6b80', '#12723a'][i] || '#182033';
      g.fillText(t, x, y - h + 17 + i * 16);
    });
    g.restore();
  }

  cv.onpointerdown = ev => {
    let { clientX: x, clientY: y } = ev;
    const held = grab(ev);
    const move = held ? held.move : mv => {
      cam.yaw -= (mv.clientX - x) / 150;
      cam.pitch = Math.min(1.5, Math.max(.25, cam.pitch + (mv.clientY - y) / 200));
      x = mv.clientX; y = mv.clientY; render();
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); held?.up(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  };
  cv.onwheel = ev => { ev.preventDefault(); onWheel(ev.deltaY > 0 ? 1.1 : .9); };

  return {
    el,
    render,
    // benda bergerak: hanya bagian ini yang dikirim ulang tiap bingkai
    move(list) { if (data) { upload('moving', list); render(); } },
    show(next) {
      data = next;
      for (const [name, list] of Object.entries(data.batches)) upload(name, list);
      upload('grid', data.grid);
      render();
    },
    // jarak (piksel) antara kursor dan sebuah titik di ruang
    screenPos(point, ev) {
      const p = data && project(camera(), point), box = cv.getBoundingClientRect();
      return p ? Math.hypot(ev.clientX - box.left - p[0], ev.clientY - box.top - p[1]) : null;
    },
    // titik di layar → titik di bidang setinggi y (0 = lantai)
    floorPos(ev, height = 0) {
      const c = camera(), box = cv.getBoundingClientRect();
      const nx = ((ev.clientX - box.left) / c.W * 2 - 1) * c.aspect / c.k, ny = (1 - (ev.clientY - box.top) / c.Hpx * 2) / c.k;
      const ray = c.f.map((v, i) => v + c.r[i] * nx + c.u[i] * ny);
      if (ray[1] >= -.001) return null;
      const t = (height - c.eye[1]) / ray[1];
      return { x: c.eye[0] + ray[0] * t, y: c.eye[2] + ray[2] * t };
    },
  };
}
