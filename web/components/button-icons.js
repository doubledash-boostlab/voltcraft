// Ikon untuk tombol aksi, dipasang di satu tempat berdasarkan tulisannya, jadi tombol baru ikut kebagian.
// Harus diimpor sesudah i18n.js: awalan "+" dan "‹" dibuang setelah teksnya diterjemahkan.
import { t } from '../i18n.js';
import { icon } from './icon.js';

const RULES = [
  [/^(Excel|Semua temuan)/, 'excel'], [/^CSV/, 'csv'], [/^(Simpan ke sheet|Unduh \d+ sheet)/, 'sheet'],
  [/^\+/, 'tambah'], [/^‹/, 'kembali'], [/^Muat ulang/, 'ulang'], [/^Ubah/, 'ubah'], [/^(Simpan|Selesaikan|Terapkan|OK|Tampilkan)/, 'centang'],
  [/^Batal/, 'silang'], [/^Hapus/, 'hapus'], [/^(Export|Unduh)/, 'unduh'], [/^Import/, 'unggah'], [/^Cetak/, 'cetak'], [/^Duplikat/, 'salin'],
  [/^Undo/, 'undo'], [/^Redo/, 'redo'], [/^Putar/, 'ulang'], [/^(Stok keluar|Keluarkan)/, 'keluar'], [/^(Stok masuk|Terima)/, 'unduh'],
  [/^Mutasi/, 'pindah'], [/^(Order|Pesan)/, 'po'], [/^Buat quotation/, 'quotation'], [/^Muat data contoh/, 'stok'], [/^Urutkan/, 'pindah'],
];
export const iconFor = (label, translate = t) => RULES.find(([re]) => re.test(label) || re.test(translate(label)))?.[1];

function decorate(button) {
  if (button.querySelector('svg') || button.dataset.lang) return;
  const key = iconFor(button.textContent.trim());
  if (!key) return;
  const text = [...button.childNodes].find(n => n.nodeType === 3 && n.data.trim());
  if (text) text.data = text.data.replace(/^\s*[+‹]\s*/, '');
  button.classList.add('act');
  button.insertAdjacentHTML('afterbegin', icon(key));
}

const sweep = node => {
  if (node.nodeType !== 1) node = node.parentElement;
  if (!node) return;
  const own = node.closest('button');
  if (own) return decorate(own);
  node.querySelectorAll('button').forEach(decorate);
};
if (globalThis.MutationObserver && globalThis.document) {
  new MutationObserver(list => list.forEach(m => { sweep(m.target); m.addedNodes.forEach(sweep); }))
    .observe(document.body, { childList: true, subtree: true });
  sweep(document.body);
}
