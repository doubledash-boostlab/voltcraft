// Team sebagai kartu: avatar, nama, email, role. Bisa dicari dan disaring per role; klik kartu untuk mengubah.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const ROLES = ['owner', 'admin', 'gudang', 'sales', 'designer', 'viewer'];
const HUES = { owner: 42, admin: 265, gudang: 150, sales: 210, designer: 325, viewer: 220 };
const initials = m => (m.name || m.email).split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');

export function teamCards(el, rows, { onOpen }) {
  let query = '', role = '';
  const used = ROLES.filter(r => rows.some(m => m.role === r));
  el.innerHTML = `<div class="teambar"><input type="search" placeholder="Cari nama atau email" aria-label="Cari anggota">
    <div class="chips" role="group" aria-label="Saring role">${[['', 'Semua', rows.length], ...used.map(r => [r, r, rows.filter(m => m.role === r).length])]
      .map(([k, t, n]) => `<button type="button" class="chip" data-role="${k}" aria-pressed="${k === ''}">${t} <b>${n}</b></button>`).join('')}</div></div>
    <div class="people"></div>`;
  const box = el.querySelector('.people');
  const draw = () => {
    const shown = rows.filter(m => (!role || m.role === role) && `${m.name || ''} ${m.email}`.toLowerCase().includes(query));
    box.innerHTML = shown.map((m, i) => `<button type="button" class="person${m.active === false ? ' off' : ''}" style="--h:${HUES[m.role] ?? 220};--i:${Math.min(i, 12)}" data-email="${esc(m.email)}">
      <span class="avatar" aria-hidden="true">${esc(initials(m))}</span>
      <span class="name">${esc(m.name || '(tanpa nama)')}</span>
      <span class="mail">${esc(m.email)}</span>
      <span class="badge">${esc(m.role)}</span>${m.active === false ? '<span class="state">nonaktif</span>' : ''}
      <span class="hint" aria-hidden="true">Ubah ›</span></button>`).join('') || '<p class="empty">Tidak ada anggota yang cocok.</p>';
  };
  el.querySelector('input').oninput = e => { query = e.target.value.toLowerCase(); draw(); };
  el.querySelector('.chips').onclick = e => {
    const chip = e.target.closest('[data-role]');
    if (!chip) return;
    role = chip.dataset.role;
    for (const c of el.querySelectorAll('[data-role]')) c.setAttribute('aria-pressed', String(c === chip));
    draw();
  };
  box.onclick = e => {
    const card = e.target.closest('.person');
    if (card) onOpen(rows.find(m => m.email === card.dataset.email));
  };
  draw();
}
