// Chat dengan Claude di panel geser kanan, bisa dibuka dari halaman mana saja.
// Web menaruh pertanyaan, sesi Claude Code milik pengguna yang menunggu dan menjawab (tanpa API key).
import { cfg, rpc } from '../core/api.js';
import { $ } from '../core/dom.js';
import { esc } from '../domain/format.js';
import { icon } from './icon.js';
import { popup } from './popup.js';
import { LOCALE } from '../i18n.js';

// pengenal suara bawaan browser; tidak ada (mis. Firefox) = tombolnya tidak ditampilkan
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;

const NOTE = { menunggu: 'Menunggu Claude…', dikerjakan: 'Claude sedang menjawab…' };
const MARK = '<img src="icon.svg" alt="" width="30" height="30">';
const IDEAS = ['Cek stok downlight', 'Ringkasan hari ini', 'Barang apa yang menipis?'];
const EMPTY = `<li class="empty">${MARK}<b>Mau tanya apa?</b>${IDEAS.map(t => `<button type="button" data-idea>${t}</button>`).join('')}</li>`;

// hanya program lokal yang punya chat; web yang di-hosting tidak
if (cfg.chat) document.body.insertAdjacentHTML('beforeend', `
  <button type="button" id="chat-open" aria-controls="chat-panel" aria-expanded="false" aria-label="Chat" title="Chat">${MARK}<span aria-hidden="true">Chat</span></button>
  <aside id="chat-panel" aria-label="Chat" inert>
    <header>${MARK}<h2>Chat</h2><button type="button" id="chat-clear">Hapus percakapan</button><button type="button" id="chat-close" aria-label="Tutup" title="Tutup">${icon('silang')}</button></header>
    <p id="chat-status" role="status"></p><ol id="chat-list" aria-live="polite"></ol>
    <form id="chat-form"><textarea id="chat-text" rows="1" required aria-label="Pertanyaan" placeholder="Tanya stok, quotation, order…"></textarea>${Speech ? `<button type="button" id="chat-mic" aria-label="Bicara" title="Bicara" aria-pressed="false">${icon('mik')}</button>` : ''}<button class="primary">Kirim</button></form>
  </aside>`);

if (cfg.chat) {
  const open = $('#chat-open'), panel = $('#chat-panel'), status = $('#chat-status'), list = $('#chat-list'), form = $('#chat-form'), input = $('#chat-text');
  let shown = '', timer, heard;
  // kotak ketik setinggi isinya (dibatasi CSS), supaya kalimat panjang atau hasil bicara tetap terlihat
  const fit = () => { input.style.height = 'auto'; input.style.height = input.scrollHeight + 'px'; };
  input.oninput = fit;
  const fail = e => popup(e.message, { title: 'Gagal' });

  // tanda sambungan: hijau tersambung, kuning menyambungkan, merah tidak tersambung
  function state({ online, connecting, error }) {
    const [kind, label] = online ? ['on', 'Tersambung'] : connecting ? ['wait', 'Menyambungkan…'] : ['off', 'Tidak tersambung'];
    status.className = kind;
    const next = label + (!online && error ? `. ${error}` : '');
    if (status.textContent !== next) status.textContent = next;
  }
  let problem;
  async function draw() {
    const { messages, ...now } = await rpc('chat.list');
    state({ ...now, error: problem });
    const next = JSON.stringify(messages);
    if (next === shown) return;
    shown = next;
    const card = m => `<li class="approval"><div>${esc(m.text)}</div>${m.status === 'setuju?'
      ? `<p><button type="button" class="primary" data-ok="${m.id}">Setujui</button><button type="button" data-no="${m.id}">Tolak</button></p>`
      : `<small>${esc(m.status)}</small>`}</li>`;
    list.innerHTML = !messages.length ? EMPTY : messages.map(m => m.role === 'approval' ? card(m) : `<li class="${m.role === 'user' ? 'me' : ''}"><div>${esc(m.text)}</div>${NOTE[m.status] ? `<small>${NOTE[m.status]}</small>` : ''}</li>`).join('');
    list.scrollTop = list.scrollHeight;
  }
  // hanya bertanya ke server selama panel terbuka
  const tick = async () => {
    await draw().catch(e => { status.className = 'off'; status.textContent = e.message; });
    clearTimeout(timer);
    if (!panel.inert) timer = setTimeout(tick, 1500);
  };
  function show(on) {
    if (!on) heard?.abort();
    panel.inert = !on;
    panel.classList.toggle('open', on);
    open.setAttribute('aria-expanded', on);
    clearTimeout(timer);
    if (on) {
      input.focus({ preventScroll: true });
      rpc('chat.connect').then(c => { problem = c.error; }).catch(fail).finally(tick);
    } else open.focus({ preventScroll: true });
  }

  // bicara mengisi kotak ketik saja; dikirim sesudah dibaca, karena chat bisa mengubah data
  const mic = $('#chat-mic');
  if (mic) mic.onclick = () => {
    if (heard) return heard.stop();
    const before = input.value.trim();
    heard = new Speech();
    heard.lang = LOCALE;
    heard.interimResults = true;
    heard.onresult = e => { input.value = [before, [...e.results].map(r => r[0].transcript).join('')].filter(Boolean).join(' '); fit(); };
    heard.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') popup('Mikrofon tidak diizinkan. Izinkan di setelan browser.', { title: 'Gagal' }); else if (e.error !== 'aborted' && e.error !== 'no-speech') popup('Suara tidak bisa dikenali di browser ini.', { title: 'Gagal' }); };
    heard.onend = () => { heard = null; mic.setAttribute('aria-pressed', false); input.focus(); };
    heard.start();
    mic.setAttribute('aria-pressed', true);
  };
  list.onclick = e => {
    const choice = e.target.closest('[data-ok], [data-no]');
    if (choice) {
      choice.parentElement.querySelectorAll('button').forEach(b => { b.disabled = true; });
      return rpc(choice.dataset.ok ? 'chat.approve' : 'chat.reject', { id: Number(choice.dataset.ok ?? choice.dataset.no) }).then(draw).catch(fail);
    }
    const idea = e.target.closest('[data-idea]');
    if (idea) { input.value = idea.textContent; fit(); input.focus(); }
  };
  open.onclick = () => show(true);
  $('#chat-close').onclick = () => show(false);
  panel.onkeydown = e => { if (e.key === 'Escape') show(false); };
  $('#chat-clear').onclick = () => rpc('chat.clear').then(draw).catch(fail);
  form.onsubmit = e => {
    e.preventDefault();
    const text = input.value.trim();
    if (text) rpc('chat.ask', { text }).then(() => { input.value = ''; fit(); return draw(); }).catch(fail);
  };
  input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
}
