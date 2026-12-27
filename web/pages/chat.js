// Chat dengan Claude: web menaruh pertanyaan, sesi Claude Code milik pengguna yang menunggu dan menjawab (tanpa API key).
import { rpc } from '../core/api.js';
import { $ } from '../core/dom.js';
import { esc } from '../domain/format.js';
import { page } from '../components/page.js';
import { popup } from '../components/popup.js';

const NOTE = { menunggu: 'Menunggu Claude…', dikerjakan: 'Claude sedang menjawab…' };

export async function chat() {
  const body = page('Chat', [['Hapus percakapan', () => rpc('chat.clear').then(draw)]]);
  body.innerHTML = `<div class="chat"><p id="chat-status" role="status"></p><ol id="chat-list" aria-live="polite"></ol>
    <form id="chat-form"><textarea id="chat-text" rows="2" required aria-label="Pertanyaan" placeholder="Tanya stok, quotation, order…"></textarea><button class="primary">Kirim</button></form></div>`;
  const status = $('#chat-status'), list = $('#chat-list'), form = $('#chat-form'), input = $('#chat-text');
  let shown = '';
  async function draw() {
    const { messages, online } = await rpc('chat.list');
    status.innerHTML = online ? 'Claude tersambung.' : 'Claude belum menunggu. Buka sesi Claude Code, lalu ketik <code>jaga chat wirely</code>.';
    status.className = online ? 'on' : '';
    const next = JSON.stringify(messages);
    if (next === shown) return;
    shown = next;
    list.innerHTML = messages.map(m => `<li class="${m.role === 'user' ? 'me' : ''}"><div>${esc(m.text)}</div>${NOTE[m.status] ? `<small>${NOTE[m.status]}</small>` : ''}</li>`).join('');
    list.scrollTop = list.scrollHeight;
  }
  form.onsubmit = e => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    rpc('chat.ask', { text }).then(() => { input.value = ''; return draw(); }).catch(err => popup(err.message, { title: 'Gagal' }));
  };
  input.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
  await draw();
  // berhenti sendiri begitu halaman diganti
  const tick = () => setTimeout(async () => { if (!list.isConnected) return; await draw().catch(() => {}); tick(); }, 1500);
  tick();
}
