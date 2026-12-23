// Vendor, customer, dan team: satu pola untuk semua data master.
import { rpc } from '../core/api.js';
import { columns } from '../domain/table.js';
import { ROLES } from '../domain/roles.js';
import { ask } from '../components/form.js';
import { grid } from '../components/grid.js';
import { page } from '../components/page.js';
import { browse } from '../components/browse.js';
import { teamCards } from '../components/team-cards.js';
import { avatarField } from '../components/avatars.js';

// urutan pilihan: hak paling kecil dulu
const ROLE_CHOICES = [...ROLES].reverse();
const HEADS = { name: 'Nama', country: 'Negara', contact: 'Kontak', email: 'Email', phone: 'Telepon', address: 'Alamat', notes: 'Catatan', role: 'Role' };
const cols = fields => columns(fields.map(k => `${k}:${HEADS[k] || k}`).join(','));

export const master = (title, entity, fields) => async () => {
  const edit = (r = {}) => ask(`Ubah ${entity === 'members' ? 'anggota' : title.toLowerCase()}`, [...fields.map(k => {
    const key = k === (entity === 'members' ? 'email' : 'name');
    return { k, value: r[k], req: key, readonly: key && !!r[k], ...(k === 'role' ? { options: ROLE_CHOICES, req: true } : {}) };
  // database yang belum dimigrasi tidak punya kolom avatar: pilihannya disembunyikan
  }), ...('avatar' in r ? [avatarField(r.avatar)] : [])],
    async data => { await rpc('master.save', { entity, data: entity === 'members' ? { ...data, active: r.active } : data }); master(title, entity, fields)(); });
  const rules = { email: 'email', phone: 'phone' };
  const inline = { fields: fields.filter(k => k !== (entity === 'members' ? 'email' : 'name')), rules,
    options: { role: ROLE_CHOICES },
    // member: role dan active selalu ikut dikirim, server menimpanya
    save: (r, k, v) => rpc('master.save', { entity, data: entity === 'members' ? { email: r.email, name: r.name ?? '', role: r.role, active: r.active, [k]: v } : { name: r.name, [k]: v } }) };
  const add = { rules, fields, required: entity === 'members' ? ['email', 'role'] : ['name'], options: { role: ROLE_CHOICES },
    save: async data => { await rpc('master.save', { entity, data }); await master(title, entity, fields)(); } };
  const rows = await rpc('master.list', { entity }), opts = { name: entity, onRow: edit, add, edit: inline };
  if (entity !== 'members') return grid(page(title), rows, cols(fields), opts);
  const invite = () => ask('Anggota baru', [
    { k: 'email', req: true }, { k: 'name' }, { k: 'role', options: ROLES, value: 'viewer', req: true, hint: 'viewer hanya bisa melihat' },
  ], async data => {
    // master.save menimpa anggota dengan email yang sama, jadi tolak dulu di sini
    if (rows.some(m => m.email.toLowerCase() === data.email.toLowerCase())) throw new Error('Email ini sudah ada di Team.');
    await rpc('master.save', { entity, data });
    await master(title, entity, fields)();
  }, { submit: 'Tambah anggota' });
  browse(page(title, [['+ Anggota', invite, true]]), rows, cols(fields), opts, el => teamCards(el, rows, { onOpen: edit }));
};
