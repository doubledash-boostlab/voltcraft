// Tema gelap (bawaan) atau terang, diingat per peramban. Dipasang saat modul dimuat supaya berlaku sejak awal.
export const theme = () => globalThis.localStorage?.getItem('vc_theme') === 'light' ? 'light' : 'dark';
export function setTheme(next) { localStorage.setItem('vc_theme', next); document.documentElement.dataset.theme = next; }
if (globalThis.document) document.documentElement.dataset.theme = theme();
