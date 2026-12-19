export const $ = (s, el = document) => el.querySelector(s);
export const main = $('#main');
export const dlg = $('#dlg');
// gambar ulang halaman yang sedang dibuka
export const reload = () => dispatchEvent(new Event('hashchange'));
