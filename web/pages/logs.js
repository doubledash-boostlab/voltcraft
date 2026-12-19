// Log aktivitas: pilih rentang tanggal dan barang atau akun, hasilnya timeline.
import { rpc } from '../core/api.js';
import { $ } from '../core/dom.js';
import { day, lastWeek, serverRange } from '../domain/dates.js';
import { stockEvent, userEvent } from '../domain/audit.js';
import { esc } from '../domain/format.js';
import { ask } from '../components/form.js';
import { download } from '../components/download.js';
import { page } from '../components/page.js';

const STEP = 100;
let range = lastWeek(); // dipakai bersama tab Stok dan User

async function timeline({ action, event, pickLabel, name, onReverse }) {
  const body = page('Log aktivitas');
  const ago = n => day(Date.now() - n * 864e5);
  body.innerHTML = `<div class="logpick"><label>Dari tanggal <input type="date" data-d="from" value="${range.from}"></label><label>Sampai tanggal <input type="date" data-d="to" value="${range.to}"></label>
    <button data-days="0">Hari ini</button><button data-days="6">7 hari</button><button data-days="29">30 hari</button>
    <label>${pickLabel} <select data-pick><option value="">Semua</option></select></label><button class="primary" data-show>Tampilkan</button><button data-xl>Export Excel</button></div>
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
        <div><h3>${esc(e.title)}</h3><div class="card">${e.detail ? `<p>${esc(e.detail)}</p>` : ''}<small>${esc(e.row.actor || '–')} · ${esc(e.row.via || '–')}</small>${onReverse && e.row.type !== 'batal' && !e.reversed ? `<button data-undo="${e.row.id}">Batalkan</button>` : ''}</div></div></li>`;
    }).join('');
    $('[data-more]', body).hidden = list.length <= shown;
  };
  const load = async () => {
    const mine = ++turn, asked = { ...range };
    $('.count', body).textContent = 'Memuat…';
    const rows = await rpc(action, { ...serverRange(asked), limit: action === 'log.audit' ? 2000 : 5000 });
    if (mine !== turn || !body.isConnected) return;
    const reversed = new Set(rows.map(r => r.reverses).filter(Boolean));
    events = rows.filter(r => (!asked.from || day(r.ts) >= asked.from) && (!asked.to || day(r.ts) <= asked.to))
      .map(row => ({ ...event(row), row, reversed: reversed.has(row.id) }));
    const value = pick.value;
    pick.innerHTML = '<option value="">Semua</option>' + [...new Set(events.map(e => e.subject).filter(Boolean))].sort().map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
    pick.value = value; shown = STEP; draw();
  };
  const run = () => load().catch(e => { $('.count', body).textContent = e.message; });
  body.oninput = e => { if (e.target === pick) { shown = STEP; draw(); } };
  body.onclick = e => {
    const { days, undo } = e.target.dataset;
    if (days !== undefined) range = { from: ago(Number(days)), to: ago(0) };
    else if ('show' in e.target.dataset) range = { from: $('[data-d="from"]', body).value, to: $('[data-d="to"]', body).value };
    else if ('more' in e.target.dataset) { shown += STEP; return draw(); }
    else if ('xl' in e.target.dataset) return download(name, chosen().map(x => ({ Waktu: new Date(x.row.ts).toLocaleString('id-ID'), Kejadian: x.title, Rincian: x.detail, Akun: x.row.actor, Lewat: x.row.via })));
    else if (undo) return onReverse(Number(undo), run);
    else return;
    for (const input of body.querySelectorAll('[data-d]')) input.value = range[input.dataset.d];
    run();
  };
  await load();
}

export const log = () => timeline({ action: 'log.movements', event: stockEvent, pickLabel: 'Barang', name: 'log-stok',
  onReverse: (id, done) => ask(`Batalkan transaksi ${id}?`, [{ k: 'note', label: 'Alasan', req: true }], async v => { await rpc('stock.reverse', { id, note: v.note }); done(); }) });

export const audit = () => timeline({ action: 'log.audit', event: userEvent, pickLabel: 'Akun', name: 'log-user' });
