// Satu-satunya tempat web berbicara dengan server: lokal (/rpc) atau Supabase.
import { ask } from '../components/form.js';
import { reload } from './dom.js';

export const cfg = window.VOLTCRAFT;

// token dari link ?k= disimpan per origin (termasuk port), lalu dihapus dari alamat
const linkKey = new URLSearchParams(location.search).get('k');
if (linkKey) { localStorage.setItem('vc_key', linkKey); history.replaceState(null, '', location.pathname + location.hash); }
let token = sessionStorage.getItem('rc_token');
export async function rpc(action, p = {}) {
  if (cfg.mode === 'local') {
    const res = await fetch('/rpc', { method: 'POST', headers: { 'content-type': 'application/json', 'x-voltcraft': '1', 'x-voltcraft-token': localStorage.getItem('vc_key') || '' }, body: JSON.stringify({ action, p }) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error);
    return j.data;
  }
  const res = await fetch(cfg.url + '/rest/v1/rpc/rc', { method: 'POST', headers: { apikey: cfg.anonKey, authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ action, p }) });
  const j = await res.json();
  if (res.status === 401) { login(); throw new Error('Silakan login'); }
  if (!res.ok) throw new Error(j.message);
  return j;
}
export function login() {
  ask('Login', [{ k: 'email', req: true }, { k: 'password', req: true }], async v => {
    const res = await fetch(cfg.url + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: cfg.anonKey, 'content-type': 'application/json' }, body: JSON.stringify(v) });
    const j = await res.json();
    if (!res.ok) throw new Error(j.error_description || j.msg);
    token = j.access_token; sessionStorage.setItem('rc_token', token); reload();
  }, { side: false, submit: 'Masuk' });
}
export const needsLogin = () => cfg.mode === 'supabase' && !token;
