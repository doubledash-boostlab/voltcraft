// Isi denah bisa dikirim lewat chat (JSON bebas), jadi satuan dan angka dibersihkan sebelum digambar.
const NUMERIC = ['x', 'y', 'w', 'h', 'rot'];
const clean = o => {
  const out = { ...o };
  for (const k of NUMERIC) if (k in out) out[k] = Number(out[k]) || 0;
  if ('floor' in out) out.floor = Math.min(20, Math.max(1, Math.round(Number(out.floor) || 1)));
  return out;
};

export function cleanDesign(data = {}) {
  const out = { ...data, unit: data.unit === 'ft' ? 'ft' : 'm' };
  for (const k of ['rooms', 'items', 'furniture', 'openings']) if (Array.isArray(out[k])) out[k] = out[k].map(clean);
  if (Array.isArray(out.wires)) out.wires = out.wires.map(w => ({ ...clean(w), points: (w.points || []).map(p => [Number(p[0]) || 0, Number(p[1]) || 0]) }));
  return out;
}
