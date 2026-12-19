// Ringkasan "apa yang berubah" untuk satu baris log aktivitas.
export function describeChange(r) {
  const changed = Object.keys(r.after || r.before).filter(k => JSON.stringify(r.before?.[k]) !== JSON.stringify(r.after?.[k]));
  return changed.map(k => r.before && r.after ? `${k}: ${JSON.stringify(r.before[k])} → ${JSON.stringify(r.after[k])}` : k).join('; ').slice(0, 300);
}
