// Format tampilan. esc() wajib untuk setiap teks data yang masuk ke HTML.
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const fmt = v => typeof v === 'number' ? v.toLocaleString('id-ID') : v;
export const rp = v => v == null ? '–' : 'Rp ' + Number(v).toLocaleString('id-ID');
export const initials = name => String(name).split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
