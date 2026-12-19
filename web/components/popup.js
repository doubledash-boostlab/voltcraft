// Pengganti alert() dan confirm() bawaan browser, memakai gaya <dialog> aplikasi.
// Selesai dengan true hanya kalau tombol utama ditekan (Esc atau Batal = false).
export function popup(message, { ask = false, title = ask ? 'Konfirmasi' : 'Pemberitahuan' } = {}) {
  const d = document.createElement('dialog');
  d.className = 'popup';
  d.innerHTML = `<form method="dialog"><h1></h1><p></p><div class="bar">${ask ? '<button value="">Batal</button>' : ''}<button class="primary" value="ok" autofocus>OK</button></div></form>`;
  d.querySelector('h1').textContent = title;
  d.querySelector('p').textContent = message;
  document.body.append(d);
  d.showModal();
  return new Promise(done => d.addEventListener('close', () => { d.remove(); done(d.returnValue === 'ok'); }));
}
