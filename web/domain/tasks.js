// Aturan papan tugas proyek.
export const COLS = [['todo', 'Belum dikerjakan'], ['doing', 'Dikerjakan'], ['review', 'Diperiksa'], ['done', 'Selesai']];
export const progress = t => t.checklist?.length ? Math.round(100 * t.checklist.filter(c => c.done).length / t.checklist.length) : t.status === 'done' ? 100 : 0;
export const parseChecklist = text => String(text || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => ({ t: s.replace(/^\[x\]\s*/i, ''), done: /^\[x\]/i.test(s) }));
export const formatChecklist = list => (list || []).map(c => (c.done ? '[x] ' : '') + c.t).join('\n');
export const isLate = (t, today) => !!t.due && t.due < today && t.status !== 'done';

// Ringkasan per proyek, urut kemunculan. tint = nomor warna, bergiliran menurut urutan nama proyek.
export function summarizeProjects(tasks) {
  const names = [...new Set(tasks.map(t => t.project))].sort();
  return Object.entries(Object.groupBy(tasks, t => t.project)).map(([name, list]) => ({
    name, total: list.length, done: list.filter(t => t.status === 'done').length,
    pct: Math.round(list.reduce((s, t) => s + (t.status === 'done' ? 100 : progress(t)), 0) / list.length),
    tint: names.indexOf(name) % 5,
  }));
}
