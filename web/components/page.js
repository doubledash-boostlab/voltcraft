// Kerangka halaman: judul, sakelar halaman berpasangan, tombol aksi.
import { $, main } from '../core/dom.js';
import { esc } from '../domain/format.js';
import { PAIRS, TITLES } from './menu.js';
import { popup } from './popup.js';

export const page = (title, buttons = []) => {
  const here = location.hash.split('/')[1], pair = PAIRS.find(p => p.includes(here));
  main.innerHTML = `<h1>${esc(title)}</h1>${pair ? `<div class="sub">${pair.map(k => `<a href="#/${k}" class="${k === here ? 'on' : ''}">${TITLES[k]}</a>`).join('')}</div>` : ''}<div class="bar" id="act"></div><div id="body"></div>`;
  for (const [label, fn, primary] of buttons) {
    const b = document.createElement('button'); b.textContent = label; if (primary) b.className = 'primary';
    b.onclick = () => Promise.resolve(fn()).catch(e => popup(e.message, { title: 'Gagal' }));
    $('#act').append(b);
  }
  // data bisa berubah dari komputer lain; halaman rincian yang sedang diisi (PO, opname, denah) tidak diberi tombol ini
  if (!/^#\/(po|opname|denah)\/\d/.test(location.hash)) {
    const b = document.createElement('button');
    b.textContent = 'Muat ulang'; b.title = 'Ambil data terbaru'; b.className = 'refresh';
    b.onclick = () => dispatchEvent(new Event('hashchange'));
    $('#act').append(b);
  }
  return $('#body');
};
