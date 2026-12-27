// Simbol listrik dan perabot denah. Dipakai editor web dan penggambar denah untuk chat (plan.js).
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
  stopkontak6: { name: 'Stop kontak 6A', g: 'Stop kontak & saklar', z: .45, color: '#555555', d: c() + l('M-.3 -.3V.3M.3 -.3V.3') },
  stopkontak16: { name: 'Stop kontak 16A', g: 'Stop kontak & saklar', z: .45, color: '#555555', d: c() + l('M0 -1.2V-.2M-.3 .2V.5M.3 .2V.5') },
  saklar: { name: 'Saklar 1 arah', g: 'Stop kontak & saklar', z: 1.35, color: '#555555', d: c(.35) + l('M.2 -.3L.8 -1.2H1.3') },
  saklar2: { name: 'Saklar 2 arah', g: 'Stop kontak & saklar', z: 1.35, color: '#555555', d: c(.35) + l('M.2 -.3L.8 -1.2H1.3M-.2 .3L-.8 1.2H-1.3') },
  saklar3: { name: 'Saklar 3 arah', g: 'Stop kontak & saklar', z: 1.35, color: '#555555', d: c(.35) + l('M.2 -.3L.8 -1.2H1.3M-.2 .3L-.8 1.2H-1.3M-.35 0H-1.3') },
  db: { name: 'Panel DB / MCB', g: 'Stop kontak & saklar', z: 1.6, color: '#b91c1c', d: '<rect x="-1.4" y="-.8" width="2.8" height="1.6"/>' + tx('DB') },
  panel: { name: 'Panel smart home', g: 'Smart home', z: 1.35, color: '#6d28d9', d: '<rect x="-1" y="-.8" width="2" height="1.6" rx=".25"/>' + tx('P') },
  gateway: { name: 'Gateway', g: 'Smart home', z: 2.2, color: '#6d28d9', d: '<rect x="-1" y="-.8" width="2" height="1.6" rx=".25"/>' + tx('GW') },
  relay: { name: 'Relay module', g: 'Smart home', z: 1.7, color: '#6d28d9', d: '<rect x="-1" y="-.8" width="2" height="1.6"/>' + tx('R') },
  sensor: { name: 'Sensor', g: 'Smart home', z: 2.5, color: '#6d28d9', d: l('M0 -1L1 .8H-1Z') },
  cctv: { name: 'CCTV', g: 'Smart home', z: 2.6, color: '#6d28d9', d: c(.6) + l('M.4 -.4L1.4 -1V1L.4 .4') },
  ap: { name: 'Access point', g: 'Smart home', z: 2.75, color: '#6d28d9', d: c(.25) + l('M-.8 -.3Q0 -1.2 .8 -.3M-.5 0Q0 -.6 .5 0') },
  ac: { name: 'AC', g: 'Smart home', z: 2.3, color: '#555555', d: '<rect x="-1.6" y="-.6" width="3.2" height="1.2"/>' + tx('AC') },
};
// Perabot: ukuran nyata dalam meter [lebar, panjang, tinggi].
export const FURNITURE = {
  sofa: ['Sofa', 2, .85, .8], kasur: ['Kasur', 1.8, 2, .5], meja_makan: ['Meja makan', 1.8, .9, .75], meja: ['Meja', 1.2, .6, .75],
  kursi: ['Kursi', .5, .5, .9], lemari: ['Lemari', 1.8, .6, 2.2], kompor: ['Kompor', .7, .55, .9], wastafel: ['Wastafel', .6, .45, .85],
  kloset: ['Kloset', .4, .65, .45], mesin_cuci: ['Mesin cuci', .6, .6, .9], tangga: ['Tangga', 1.2, 3, 1.4], lift: ['Lift', 1.5, 1.5, 2.4],
};
export const WIRES = { lampu: ['Kabel lampu', '#2f7d32', 2.75], daya: ['Kabel daya', '#dc2626', .3] };
