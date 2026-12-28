// Titik masuk web: daftar halaman dan navigasi. Peta folder: skills/kembangkan/SKILL.md.
import './core/theme.js';
import './i18n.js';
import './components/button-icons.js';
import { cfg, rpc, login, needsLogin } from './core/api.js';
import { $, main, dlg } from './core/dom.js';
import { esc, rp } from './domain/format.js';
import { columns as col } from './domain/table.js';
import { ask } from './components/form.js';
import { grid } from './components/grid.js';
import { page } from './components/page.js';
import { browse } from './components/browse.js';
import { popup } from './components/popup.js';
import { drawNav } from './components/nav.js';
import { dashboard } from './pages/dashboard.js';
import { proyek } from './pages/proyek.js';
import { stok } from './pages/stok.js';
import { log, audit } from './pages/logs.js';
import { master } from './pages/master.js';
import { quotation } from './pages/quotation.js';
import { denah } from './pages/denah.js';
import { pengaturan } from './pages/pengaturan.js';
import { inventory } from './pages/inventory.js';
import { pasang } from './pages/pasang.js';
import { analisa } from './pages/analisa.js';
import { bantuan } from './pages/bantuan.js';
import { startTour } from './components/tour.js';
import './components/chat-panel.js';

const inv = inventory({ rpc, page, grid, browse, col, ask, popup, rp, esc, $ });
const PAGES = {
  dashboard, analisa, bantuan, proyek, stok, log, denah, quotation, pengaturan, pasang, aktivitas: audit, po: inv.po, opname: inv.opname,
  vendor: master('Vendor', 'vendors', ['name', 'country', 'contact', 'email', 'phone', 'notes']),
  customer: master('Customer', 'customers', ['name', 'address', 'contact', 'email', 'phone', 'notes']),
  grup: master('Grup', 'groups', ['name']),
  brand: master('Brand', 'brands', ['name']),
  team: master('Team', 'members', ['email', 'name', 'role']),
};

async function route() {
  const [, name = 'dashboard', arg] = location.hash.split('/');
  // belum tersambung: semua alamat menuju Pengaturan Awal
  const fn = cfg.setup ? pasang : Object.hasOwn(PAGES, name) ? PAGES[name] : PAGES.dashboard;
  document.body.classList.toggle('setting-up', fn === pasang);
  if (fn !== pasang) drawNav(name);
  main.onclick = main.oninput = main.onkeydown = null;
  if (dlg.classList.contains('side')) dlg.close();
  // setiap pindah halaman: penanda memuat selama data diambil, lalu isinya muncul perlahan
  const here = location.hash;
  main.classList.remove('fade');
  main.innerHTML = '<div class="loading" role="status"><i aria-hidden="true"></i>Memuat…</div>';
  try { await fn(arg && decodeURIComponent(arg)); }
  catch (e) { main.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
  // sudah pindah lagi selagi memuat: gambar ulang halaman yang sekarang, jangan biarkan yang lama menimpanya
  if (location.hash !== here) return route();
  void main.offsetWidth;
  main.classList.add('fade');
  if (fn !== pasang && !localStorage.getItem('vc_tour') && !dlg.open) startTour();
}
// layar pembuka: sekali per tab, lalu dibuang
const splash = document.getElementById('splash');
if (sessionStorage.getItem('vc_splash')) splash?.remove();
else { sessionStorage.setItem('vc_splash', '1'); setTimeout(() => splash?.remove(), 2000); }
addEventListener('hashchange', route);
if (cfg.mode === 'supabase' && !cfg.url) main.textContent = 'Isi web/config.js dengan URL dan anon key Supabase.';
else if (needsLogin()) login();
else route();
