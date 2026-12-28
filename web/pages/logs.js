// Log aktivitas: pilih rentang tanggal dan barang atau akun, hasilnya timeline. Hanya dibaca: tidak ada tombol ubah atau batal.
import { rpc } from '../core/api.js';
import { $ } from '../core/dom.js';
import { day, lastWeek, serverRange } from '../domain/dates.js';
import { stockEvent, userEvent } from '../domain/audit.js';
import { esc } from '../domain/format.js';
import { download, downloadCsv } from '../components/download.js';
import { page } from '../components/page.js';

const STEP = 100;
let range = lastWeek(); // dipakai bersama tab Stok dan User

// rincian yang bisa dibuka: tabel Sebelum/Sesudah, baris baru atau berubah ditandai, JSON asli di bawahnya
const cell = (lines, other) => lines.map(l => other && !other.includes(l) ? `<mark>${esc(l)}</mark>` : esc(l)).join('<br>');
const table = (head, rows) => `<table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>`;
const detail = e => {
  // stok: satu kejadian = daftar kolom dan nilai; user: sebelum dan sesudah
  const rows = e.fields ?? e.changes;
  if (!rows?.length) return '';
  return `<details><summary>Lihat detail (${rows.length})</summary>${e.fields
    ? table(['Kolom', 'Nilai'], e.fields.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join(''))
    : table(['Kolom', 'Sebelum', 'Sesudah'], e.changes.map(c => `<tr><th>${esc(c.field)}</th><td>${cell(c.before)}</td><td>${cell(c.after, c.before)}</td></tr>`).join(''))}
    <details><summary>Data mentah (JSON)</summary><pre>${esc(JSON.stringify(e.raw, null, 2))}</pre></details></details>`;
};

async function timeline({ action, event, pickLabel, name }) {
  const body = page('Log aktivitas');
  const ago = n => day(Date.now() - n * 864e5);
  body.innerHTML = `<div class="logpick"><label>Dari tanggal <input type="date" data-d="from" value="${range.from}"></label><label>Sampai tanggal <input type="date" data-d="to" value="${range.to}"></label>
    <button data-days="0">Hari ini</button><button data-days="6">7 hari</button><button data-days="29">30 hari</button>
    <label>${pickLabel} <select data-pick><option value="">Semua</option></select></label><button class="primary" data-show>Tampilkan</button><button data-xl>Export Excel</button><button data-csv>CSV</button></div>
    <p class="count"></p><ol class="timeline"></ol><button data-more hidden>Tampilkan lebih banyak</button>`;
  let events = [], shown = STEP, turn = 0;
  const pick = $('[data-pick]', body);
  const chosen = () => events.filter(e => !pick.value || e.subject === pick.value);
  const draw = () => {
    const list = chosen();
    $('.count', body).textContent = list.length ? `${list.length} kejadian` : 'Tidak ada kejadian pada rentang ini.';
    $('.timeline', body).innerHTML = list.slice(0, shown).map(e => {
      const at = new Date(e.row.ts);
      return `<li class="${e.tone}"><time>${esc(at.toLocaleDateString('id-ID'))}<b>${esc(at.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }))}</b></time><i aria-hidden="true">${e.mark}</i>
        <div><h3>${esc(e.title)}</h3><div class="card">${e.detail ? `<p>${esc(e.detail)}</p>` : ''}<small>${esc(e.row.actor || '–')} · ${esc(e.row.via || '–')}</small>${detail(e)}</div></div></li>`;
    }).join('');
    $('[data-more]', body).hidden = list.length <= shown;
  };
  const load = async () => {
    const mine = ++turn, asked = { ...range };
    $('.count', body).textContent = 'Memuat…';
    const rows = await rpc(action, { ...serverRange(asked), limit: action === 'log.audit' ? 2000 : 5000 });
    if (mine !== turn || !body.isConnected) return;
    events = rows.filter(r => (!asked.from || day(r.ts) >= asked.from) && (!asked.to || day(r.ts) <= asked.to))
      .map(row => ({ ...event(row), row }));
    const value = pick.value;
    pick.innerHTML = '<option value="">Semua</option>' + [...new Set(events.map(e => e.subject).filter(Boolean))].sort().map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
    pick.value = value; shown = STEP; draw();
  };
  const run = () => load().catch(e => { $('.count', body).textContent = e.message; });
  body.oninput = e => { if (e.target === pick) { shown = STEP; draw(); } };
  body.onclick = e => {
    const { days } = e.target.dataset;
    if (days !== undefined) range = { from: ago(Number(days)), to: ago(0) };
    else if ('show' in e.target.dataset) range = { from: $('[data-d="from"]', body).value, to: $('[data-d="to"]', body).value };
    else if ('more' in e.target.dataset) { shown += STEP; return draw(); }
    else if ('xl' in e.target.dataset || 'csv' in e.target.dataset) return ('csv' in e.target.dataset ? downloadCsv : download)(name, chosen().map(x => ({ Waktu: new Date(x.row.ts).toLocaleString('id-ID'), Kejadian: x.title, Rincian: x.detail, Akun: x.row.actor, Lewat: x.row.via })));
    else return;
    for (const input of body.querySelectorAll('[data-d]')) input.value = range[input.dataset.d];
    run();
  };
  await load();
}

export const log = () => timeline({ action: 'log.movements', event: stockEvent, pickLabel: 'Barang', name: 'log-stok' });

export const audit = () => timeline({ action: 'log.audit', event: userEvent, pickLabel: 'Akun', name: 'log-user' });
