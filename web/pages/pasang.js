// Pengaturan Awal: token Supabase hanya disimpan di variabel halaman ini, tidak di browser dan tidak di komputer.
import { rpc, cfg } from '../core/api.js';
import { main } from '../core/dom.js';
import { esc } from '../domain/format.js';

export async function pasang() {
  let token = '', projects = [], orgs = [];
  main.innerHTML = `<div class="setup"><img src="icon.svg" alt="Wirely" class="setup-logo"><h1>Pengaturan Awal</h1>
    <ol>
      <li><b>Buat akun Supabase</b><p>Gratis. Data Wirely disimpan di sana.</p><a href="https://supabase.com/dashboard/sign-up" target="_blank" rel="noopener">Buka Supabase</a></li>
      <li><b>Tempel token</b><p>Token dipakai untuk menyiapkan database, lalu dilupakan. Sesudah selesai boleh dihapus di Supabase.</p><a href="https://supabase.com/dashboard/account/tokens" target="_blank" rel="noopener">Buat token</a>
        <form id="f-token"><input type="password" name="token" autocomplete="off" required aria-label="Token" placeholder="sbp_…"><button class="primary">Lanjut</button></form></li>
      <li id="s-db" hidden><b>Pilih database</b><form id="f-pick"><select name="ref" aria-label="Database"></select></form>
        <form id="f-new"><p>Belum punya? Buat baru:</p><input name="name" value="wirely" required aria-label="Nama database"><select name="org" aria-label="Organisasi"></select><button>Buat baru</button></form></li>
      <li id="s-me" hidden><b>Akun untuk masuk</b><form id="f-me">
        <label>Nama<input name="name" required></label><label>Email<input name="email" type="email" required></label>
        <label>Password<input name="password" type="password" minlength="8" autocomplete="new-password" required></label>
        <p>Database lama? Isi email dan password yang sudah ada.</p><button class="primary">Pasang</button></form></li>
    </ol>
    <p id="setup-msg" role="status"></p></div>`;
  const q = s => main.querySelector(s), pick = q('#f-pick').ref;
  const say = (text, bad) => { q('#setup-msg').textContent = text; q('#setup-msg').className = bad ? 'err' : ''; };
  const busy = async (form, text, fn) => {
    const buttons = form.querySelectorAll('button'); buttons.forEach(b => b.disabled = true); say(text);
    try { await fn(); } catch (e) { say(e.message, true); }
    buttons.forEach(b => b.disabled = false);
  };
  const list = async chosen => {
    ({ projects, orgs } = await rpc('pasang.projects', { token }));
    pick.innerHTML = projects.map(p => `<option value="${esc(p.ref)}">${esc(p.name)}${p.ready ? '' : ` (${esc(p.status)})`}</option>`).join('');
    if (chosen) pick.value = chosen;
    q('#f-new').org.innerHTML = orgs.map(o => `<option value="${esc(o.slug)}">${esc(o.name)}</option>`).join('');
    q('#f-pick').hidden = !projects.length;
    q('#s-db').hidden = false;
    q('#s-me').hidden = !projects.length;
  };

  q('#f-token').onsubmit = e => {
    e.preventDefault(); token = e.target.token.value.trim();
    busy(e.target, 'Memeriksa token…', async () => { await list(); say(''); });
  };
  q('#f-pick').onsubmit = e => e.preventDefault();
  q('#f-new').onsubmit = e => {
    e.preventDefault();
    const f = e.target;
    busy(f, 'Membuat database, biasanya 1 sampai 3 menit…', async () => {
      const { ref } = await rpc('pasang.create', { token, org: f.org.value, name: f.elements.name.value });
      for (let i = 0; i < 60; i++) {
        await list(ref);
        if (projects.find(p => p.ref === ref)?.ready) return say('Database jadi. Isi akun di bawah.');
        await new Promise(r => setTimeout(r, 5000));
      }
      throw new Error('Database belum siap. Tunggu sebentar, lalu tempel token lagi.');
    });
  };
  q('#f-me').onsubmit = e => {
    e.preventDefault();
    const f = e.target;
    busy(f, 'Menyiapkan database dan menyambungkan…', async () => {
      const { steps } = await rpc('pasang.run', { token, ref: pick.value, name: f.elements.name.value, email: f.email.value, password: f.password.value });
      token = ''; cfg.setup = false;
      main.innerHTML = `<div class="setup"><img src="icon.svg" alt="Wirely" class="setup-logo"><h1>Selesai</h1>
        <ul>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
        <p>Tutup penuh lalu buka lagi Claude, kemudian ketik <code>cek stok</code>.</p><a href="#/dashboard">Buka Dashboard</a></div>`;
    });
  };
}
