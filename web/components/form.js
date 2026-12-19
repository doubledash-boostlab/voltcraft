// Form isian di panel kanan (atau dialog tengah untuk login): label jelas, tanda wajib, petunjuk, validasi per kolom,
// header dan tombol tetap terlihat, dan konfirmasi sebelum membuang isian yang belum disimpan.
import { validate } from '../domain/validate.js';
import { popup } from './popup.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// bawaan per nama kolom; bisa ditimpa di tiap form
const FIELDS = {
  sku: { label: 'SKU' }, name: { label: 'Nama', wide: true }, brand: { label: 'Brand' }, grp: { label: 'Grup' }, sub_grp: { label: 'Sub grup' },
  uom: { label: 'Satuan', hint: 'Mis. pcs, set, meter' }, vendor: { label: 'Vendor', hint: 'Vendor baru otomatis ditambahkan' },
  sell_price: { label: 'Harga jual', rule: 'money', mode: 'decimal', hint: 'Rupiah, mis. 150.000' },
  cost: { label: 'Harga modal', rule: 'money', mode: 'decimal', hint: 'Rupiah' },
  min_stock: { label: 'Stok minimum', rule: 'money', mode: 'decimal', hint: 'Di bawah angka ini berstatus menipis' },
  email: { label: 'Email', type: 'email', rule: 'email', wide: true }, password: { label: 'Password', type: 'password', wide: true },
  phone: { label: 'Telepon', type: 'tel', rule: 'phone' }, country: { label: 'Negara' }, contact: { label: 'Kontak' },
  address: { label: 'Alamat', wide: true }, notes: { label: 'Catatan', wide: true }, note: { label: 'Catatan', wide: true },
  role: { label: 'Role' }, code: { label: 'Kode', hint: 'Singkat, mis. UTAMA' },
};

const control = (f, id) => {
  const attrs = `id="${id}" name="${f.k}" aria-describedby="${id}-msg"${f.req ? ' aria-required="true"' : ''}${f.readonly ? ' readonly' : ''}`;
  // mount: tampilan sendiri (mis. tabel) yang mengisi textarea tersembunyi
  if (f.mount) return `<div class="mount"></div><textarea ${attrs} hidden>${esc(f.value)}</textarea>`;
  if (f.options) return `<select ${attrs}>${f.options.map(o => `<option ${o === f.value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  if (f.area) return `<textarea ${attrs} rows="${f.rows || 3}">${esc(f.value)}</textarea>`;
  return `<input ${attrs} type="${f.type || 'text'}" autocomplete="${f.type === 'password' ? 'current-password' : 'off'}"${f.mode ? ` inputmode="${f.mode}"` : ''} value="${esc(f.value)}">`;
};

// preview(values): ringkasan yang dihitung ulang selagi mengisi
export function ask(title, fields, onOk, { side = true, submit = 'Simpan', preview, wide } = {}) {
  const dlg = document.querySelector('#dlg');
  if (dlg.open) dlg.close();
  dlg.className = [side && 'side', wide && 'broad'].filter(Boolean).join(' ');
  const list = fields.map(f => {
    const all = { ...FIELDS[f.k], ...f };
    const rules = [all.req ? 'req' : '', all.rule || ''].join(' ').trim();
    return { ...all, label: all.label || all.k, rules, req: rules.split(' ').includes('req'), wide: all.wide || all.area || !!all.mount };
  });
  dlg.innerHTML = `<form novalidate aria-labelledby="dlg-title">
    <header><h1 id="dlg-title">${esc(title)}</h1><button type="button" class="x" aria-label="Tutup">×</button></header>
    <div class="fields">${list.map((f, i) => `${f.section ? `<h2>${esc(f.section)}</h2>` : ''}<div class="field${f.wide ? ' wide' : ''}">
      <label for="f${i}">${esc(f.label)}${f.req ? ' <span class="star" aria-hidden="true">*</span>' : ''}</label>${control(f, 'f' + i)}
      <small id="f${i}-msg" class="msg" data-hint=""></small></div>`).join('')}${preview ? '<p class="preview wide" aria-live="polite"></p>' : ''}</div>
    <footer><p class="err" role="alert"></p><div class="bar"><button type="button" id="x">Batal</button><button class="primary">${esc(submit)}</button></div></footer></form>`;
  const form = dlg.querySelector('form'), save = form.querySelector('button.primary'), err = form.querySelector('.err');
  const input = i => form.querySelector('#f' + i);
  const show = (i, error) => {
    const msg = form.querySelector(`#f${i}-msg`);
    msg.textContent = error || msg.dataset.hint;
    msg.classList.toggle('bad', !!error);
    input(i).setAttribute('aria-invalid', String(!!error));
  };
  // isian lama yang tidak diubah tidak diperiksa ulang formatnya, supaya data lama tidak mengunci form
  const check = (f, i) => {
    const raw = input(i).value;
    if (f.readonly || (raw === String(f.value ?? '') && !(f.req && !raw.trim()))) return { value: raw.trim(), error: '' };
    return validate(f.rules, raw, f.value);
  };
  list.forEach((f, i) => { if (f.mount) f.mount(input(i).previousElementSibling, input(i), k => input(list.findIndex(x => x.k === k))); });
  const touched = new Set();
  list.forEach((f, i) => {
    show(i, '');
    input(i).oninput = () => { touched.add(i); err.textContent = ''; show(i, ''); };
    input(i).onblur = () => { if (touched.has(i)) show(i, check(f, i).error); };
  });
  if (preview) {
    const box = form.querySelector('.preview');
    let timer, turn = 0;
    const update = () => { clearTimeout(timer); timer = setTimeout(async () => {
      const mine = ++turn, text = await preview(Object.fromEntries(new FormData(form))).catch(e => e.message);
      if (mine === turn) box.replaceChildren(text); // teks atau elemen
    }, 500); };
    form.addEventListener('input', update);
    update();
  }
  const snapshot = () => JSON.stringify([...new FormData(form)]);
  const start = snapshot();
  let asking = false;
  const tryClose = async () => {
    if (asking) return;
    asking = true;
    if (snapshot() === start || await popup('Isian yang belum disimpan akan hilang.', { ask: true, title: 'Buang perubahan?' })) dlg.close();
    asking = false;
  };
  form.querySelector('#x').onclick = form.querySelector('.x').onclick = tryClose;
  dlg.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); tryClose(); } };
  form.onsubmit = async e => {
    e.preventDefault();
    if (save.disabled) return;
    const values = {};
    let first = null;
    list.forEach((f, i) => {
      const { value, error } = check(f, i);
      show(i, error);
      if (error) first ??= input(i);
      // dikosongkan dari nilai lama ikut dikirim; kosong sejak awal tidak
      else if (value !== '' || String(f.value ?? '') !== '') values[f.k] = value;
    });
    if (first) return first.focus();
    save.disabled = true;
    save.textContent = 'Menyimpan…';
    try { await onOk(values); dlg.close(); }
    catch (x) { err.textContent = x.message; }
    finally { save.disabled = false; save.textContent = submit; }
  };
  dlg.showModal();
  list.some((f, i) => !f.readonly && (input(i).focus(), true));
}
