import { $ } from '../core/dom.js';
import { VERSION } from '../version.js';
import { icon } from './icon.js';
import { TITLES, PAIRS, MENU, NAV } from './menu.js';

export function drawNav(name) {
  const here = k => k === name || PAIRS.some(p => p[0] === k && p[1] === name);
  const link = k => `<a href="#/${k}" class="${here(k) ? 'on' : ''}" ${here(k) ? 'aria-current="page"' : ''}>${icon(k === 'brand' ? 'brand_item' : k)}${MENU[k] || TITLES[k]}</a>`;
  $('#nav').innerHTML = `<div class="brand">${icon('brand')}VoltCraft</div>` + NAV.map(item => {
    if (typeof item === 'string') return link(item);
    const [title, glyph, keys] = item, shown = keys.some(here) || localStorage.getItem('vc_nav_' + glyph) !== 'tutup';
    return `<div class="group"><button type="button" data-group="${glyph}" class="${keys.some(here) ? 'in' : ''}" aria-expanded="${shown}">${icon(glyph)}<span>${title}</span>${icon('chevron')}</button><div class="items" ${shown ? '' : 'hidden'}>${keys.map(link).join('')}</div></div>`;
  }).join('') + `<small class="version">VoltCraft v${VERSION}</small>`;
  $('#nav a.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); // menu geser di HP: halaman aktif terlihat
  for (const toggle of $('#nav').querySelectorAll('.group > button')) toggle.onclick = () => {
    const show = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', show);
    toggle.nextElementSibling.hidden = !show;
    localStorage.setItem('vc_nav_' + toggle.dataset.group, show ? 'buka' : 'tutup');
  };
}
