import { esc } from '../domain/format.js';
import { summarizeProjects } from '../domain/tasks.js';

export const projectBars = tasks => summarizeProjects(tasks).map(p =>
  `<button class="proj t${p.tint}" data-project="${esc(p.name)}"><b>${esc(p.name)}</b><span>${p.done} dari ${p.total} tugas selesai</span><span class="track"><i style="width:${p.pct}%"></i></span><em>${p.pct}%</em></button>`).join('');
