// Daftar barang quotation sebagai tabel. Nilai form tetap teks "SKU, qty, ruang, harga" di textarea tersembunyi.
import { esc, fmt, rp } from '../domain/format.js';
import { parseLines, formatLines, lineInfo, designFloors, designLines, missingAccessories } from '../domain/quotation.js';
import { validate } from '../domain/validate.js';

// stockOf(gudang) => daftar barang dengan sisa di gudang itu
// source (opsional): { designs, id, load(id) => isi denah, pick(design) }
export const lineTable = (stockOf, warehouseKey, source) => (box, field, control) => {
  const warehouse = () => control(warehouseKey);
  let lines = parseLines(field.value), items = [], turn = 0;
  const money = v => { const n = validate('money', v).value; return n === '' || Number.isNaN(Number(n)) ? undefined : Number(n); };
  box.innerHTML = `<p class="stockstate" role="status"></p><div class="linescroll"><table><thead><tr><th>SKU</th><th>Nama barang</th><th>Qty</th><th>Ruang</th><th>Harga</th><th>Total</th><th>Stok gudang</th><th></th></tr></thead><tbody></tbody></table></div>
    <div class="linefoot"><button type="button" data-add>+ Barang</button><span aria-live="polite"></span></div><datalist id="sku-list"></datalist>`;
  const body = box.querySelector('tbody');
  // hanya kolom hitungan yang digambar ulang, supaya kursor tidak lompat saat mengetik
  const info = () => {
    const rows = lineInfo(lines, items);
    rows.forEach((r, i) => {
      const tr = body.rows[i];
      tr.querySelector('.nm').textContent = r.name;
      tr.querySelector('[data-k="price"]').placeholder = r.sell_price == null ? '–' : fmt(r.sell_price);
      tr.querySelector('.tot').textContent = r.total == null ? '–' : rp(r.total);
      const stock = tr.querySelector('.stk');
      stock.textContent = r.stock;
      stock.classList.toggle('bad', r.short);
    });
    const kurang = new Set(rows.filter(r => r.short).map(r => String(r.sku).toLowerCase())).size, state = box.querySelector('.stockstate');
    state.textContent = !rows.some(r => r.sku) || !items.length ? '' : kurang ? `✗ ${kurang} barang kurang di gudang ${warehouse()?.value || ''}: mutasi atau order dulu` : `✓ Stok aman di gudang ${warehouse()?.value || ''}`;
    state.className = 'stockstate ' + (kurang ? 'bad' : 'aman');
    box.querySelector('.linefoot span').textContent = `${lines.length} baris · ${fmt(rows.reduce((a, r) => a + (Number(r.qty) || 0), 0))} barang · ${rp(rows.reduce((a, r) => a + (r.total || 0), 0))}`;
  };
  const draw = () => {
    const cell = (l, k, label, extra = '') => `<input data-k="${k}" aria-label="${label}" value="${esc(l[k] ?? '')}" ${extra}>`;
    body.innerHTML = lines.map(l => `<tr><td>${cell(l, 'sku', 'SKU', 'list="sku-list"')}</td><td class="nm"></td><td>${cell(l, 'qty', 'Qty', 'inputmode="decimal"')}</td><td>${cell(l, 'room', 'Ruang')}</td>
      <td>${cell(l, 'price', 'Harga', 'inputmode="decimal"')}</td><td class="num tot"></td><td class="stk"></td><td><button type="button" data-del aria-label="Hapus baris">×</button></td></tr>`).join('');
    info();
  };
  const sync = () => { field.value = formatLines(lines.filter(l => l.sku)); field.dispatchEvent(new Event('input', { bubbles: true })); };
  box.addEventListener('input', e => {
    const k = e.target.dataset.k;
    if (!k) return;
    const l = lines[e.target.closest('tr').sectionRowIndex], v = e.target.value;
    l[k] = k === 'qty' ? Number(money(v) ?? 0) : k === 'price' ? money(v) : v.replace(/[,\n]/g, ' ').trim();
    info(); sync();
  });
  box.addEventListener('click', e => {
    if ('del' in e.target.dataset) lines.splice(e.target.closest('tr').sectionRowIndex, 1);
    else if ('add' in e.target.dataset) lines.push({ sku: '', qty: 1, room: lines.at(-1)?.room || '' });
    else return;
    draw(); sync();
    if ('add' in e.target.dataset) body.lastElementChild.querySelector('input').focus();
  });
  box.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); });
  const load = async () => {
    const mine = ++turn, next = await stockOf(warehouse()?.value || '').catch(() => []);
    if (mine !== turn) return;
    items = next;
    box.querySelector('datalist').innerHTML = items.map(i => `<option value="${esc(i.sku)}">${esc(i.name)}</option>`).join('');
    info();
  };
  warehouse()?.addEventListener('change', load);
  draw(); load();
  if (!source?.designs.length) return;
  // isi daftar dari denah: satu lantai atau semuanya
  box.insertAdjacentHTML('afterbegin', `<div class="linesource"><label>Isi dari denah <select data-s="design"><option value="">Tanpa denah</option>${source.designs.map(d => `<option value="${d.id}" ${d.id === source.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>
    <label>Lantai <select data-s="floor" disabled><option value="">Semua lantai</option></select></label></div>`);
  const pick = box.querySelector('[data-s="design"]'), floorSel = box.querySelector('[data-s="floor"]');
  let data = null;
  const open = async () => {
    data = pick.value ? await source.load(Number(pick.value)) : null;
    const floors = designFloors(data);
    floorSel.innerHTML = '<option value="">Semua lantai</option>' + floors.map(f => `<option value="${f}">Lantai ${f}</option>`).join('');
    floorSel.disabled = floors.length < 2;
  };
  const fill = () => {
    const next = designLines(data, Number(floorSel.value) || 0);
    lines = [...next, ...missingAccessories(next, items)];
    draw(); sync();
  };
  pick.addEventListener('change', async () => { await open(); source.pick(source.designs.find(d => d.id === Number(pick.value))); if (data) fill(); });
  floorSel.addEventListener('change', fill);
  if (pick.value) open();
};
