// Aturan isian quotation.
export const parseLines = text => String(text || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => {
  const [sku, qty, room, price] = s.split(',').map(x => x.trim());
  return { sku, qty: Number(qty), room, price: price ? Number(price) : undefined };
});
export const formatLines = lines => lines.map(l => [l.sku, l.qty, l.room || '', l.price || ''].join(', ')).join('\n');

// Aksesoris wajib (mis. driver) yang belum ada di daftar.
export function missingAccessories(lines, items) {
  const need = {};
  for (const l of lines) for (const sku of items.find(i => i.sku === l.sku)?.butuh || []) need[sku] = (need[sku] || 0) + l.qty;
  for (const l of lines) if (need[l.sku]) need[l.sku] -= l.qty;
  return Object.entries(need).filter(([, qty]) => qty > 0).map(([sku, qty]) => ({ sku, qty, room: 'Aksesoris' }));
}
