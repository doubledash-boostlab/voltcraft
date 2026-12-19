// Papan tugas proyek.
import { rpc } from '../core/api.js';
import { $, main, dlg } from '../core/dom.js';
import { esc, initials } from '../domain/format.js';
import { COLS, progress, parseChecklist, formatChecklist, isLate, summarizeProjects } from '../domain/tasks.js';
import { ask } from '../components/form.js';
import { page } from '../components/page.js';
import { popup } from '../components/popup.js';
import { dragCards } from '../components/drag.js';
import { projectBars } from '../components/project-bars.js';

let projectFilter = '';
export const setProjectFilter = name => { projectFilter = name; };
export async function proyek() {
  const all = await rpc('task.list');
  if (!all.some(t => t.project === projectFilter)) projectFilter = '';
  const act = fn => fn().then(proyek).catch(e => popup(e.message, { title: 'Gagal' }));
  const edit = (t = {}) => {
    ask(t.id ? 'Ubah tugas' : 'Tugas baru', [
      { k: 'title', label: 'Judul tugas', value: t.title, req: true, wide: true },
      { k: 'project', label: 'Proyek', value: t.project || projectFilter, req: true },
      { k: 'status', label: 'Status', options: COLS.map(c => c[0]), value: t.status || 'todo' },
      { k: 'assignee', label: 'Penanggung jawab', value: t.assignee },
      { k: 'due', label: 'Tenggat', type: 'date', value: t.due },
      { k: 'tags', label: 'Label', hint: 'Pisahkan dengan koma', value: t.tags, wide: true },
      { k: 'checklist', label: 'Checklist', area: true, rows: 5, hint: 'Satu per baris, awali [x] bila selesai', value: formatChecklist(t.checklist) },
      { k: 'note', label: 'Catatan', value: t.note },
    ], async v => {
      const checklist = parseChecklist(v.checklist);
      await rpc('task.save', { id: t.id, project: '', title: '', assignee: '', due: '', tags: '', note: '', ...v, checklist });
      proyek();
    });
    if (!t.id) return;
    const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Hapus tugas'; del.className = 'danger';
    del.onclick = async () => { if (await popup(`Hapus tugas "${t.title}"?`, { ask: true })) { dlg.close(); act(() => rpc('task.delete', { id: t.id })); } };
    $('.bar', dlg).append(del);
  };
  const body = page('Task', [['+ Tugas', () => edit(), true]]);
  const today = new Date().toLocaleDateString('sv');
  const shown = all.filter(t => !projectFilter || t.project === projectFilter);
  const tints = Object.fromEntries(summarizeProjects(all).map(x => [x.name, x.tint]));
  const cardHtml = t => `<article class="task t${tints[t.project]}" tabindex="0" data-id="${t.id}">
    <div class="tags"><span>${esc(t.project)}</span>${(t.tags || '').split(',').filter(x => x.trim()).map(x => `<span>#${esc(x.trim())}</span>`).join('')}</div>
    <h3>${esc(t.title)}</h3>
    ${(t.checklist || []).map((c, i) => `<label><input type="checkbox" data-check="${i}" ${c.done ? 'checked' : ''}>${esc(c.t)}</label>`).join('')}
    ${t.note ? `<p>${esc(t.note)}</p>` : ''}
    <div class="meter"><span>Progres</span><span>${progress(t)}%</span></div>
    <div class="dots" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i class="${i < Math.round(progress(t) * .12) ? 'on' : ''}"></i>`).join('')}</div>
    <footer>${t.assignee ? `<span class="who" title="${esc(t.assignee)}">${esc(initials(t.assignee))}</span>` : '<span></span>'}${t.due ? `<span class="${isLate(t, today) ? 'late' : ''}">${isLate(t, today) ? 'Lewat tenggat ' : 'Tenggat '}${esc(t.due)}</span>` : ''}</footer></article>`;
  body.innerHTML = all.length ? `<div class="projects">${projectBars(all)}</div>
    <div class="board">${COLS.map(([k, title]) => { const list = shown.filter(t => t.status === k); return `<section data-col="${k}"><h2>${title}<small>${list.length}</small></h2>${list.map(cardHtml).join('')}</section>`; }).join('')}</div>`
    : '<div class="card"><h2>Belum ada tugas</h2><p class="empty">Klik "+ Tugas", atau tulis di chat: "buat tugas survey untuk proyek Rumah Budi".</p></div>';

  const find = el => all.find(t => t.id === Number(el.closest('.task')?.dataset.id));
  main.onclick = e => {
    const project = e.target.closest('.proj')?.dataset.project;
    if (project) { projectFilter = projectFilter === project ? '' : project; return proyek(); }
    const box = e.target.dataset.check, t = find(e.target);
    if (box != null) return act(() => rpc('task.save', { id: t.id, checklist: t.checklist.map((c, i) => i === Number(box) ? { ...c, done: e.target.checked } : c) }));
    if (t && !e.target.closest('label')) edit(t);
  };
  body.onkeydown = e => { if (e.key === 'Enter' && e.target.classList.contains('task')) edit(find(e.target)); };
  const board = $('.board', body), rank = id => all.findIndex(t => t.id === id); // urutan dari server: tenggat, lalu id
  if (board) dragCards(board, { compare: (a, b) => rank(a) - rank(b), drop: (id, status) => act(() => rpc('task.save', { id, status })) });
  $('.proj[data-project="' + CSS.escape(projectFilter) + '"]', body)?.classList.add('on');
}
