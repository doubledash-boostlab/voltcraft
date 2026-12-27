import { $ } from '../core/dom.js';
import { VERSION } from '../version.js';
import { icon } from './icon.js';
import { TITLES, PAIRS, MENU, NAV } from './menu.js';

export function drawNav(name) {
  const here = k => k === name || PAIRS.some(p => p[0] === k && p[1] === name);
  const link = k => `<a href="#/${k}" class="${here(k) ? 'on' : ''}" ${here(k) ? 'aria-current="page"' : ''}>${icon(k === 'brand' ? 'brand_item' : k)}${MENU[k] || TITLES[k]}</a>`;
  $('#nav').innerHTML = `<div class="brand"><span class="name">Wirely</span><small>by <span class="logo" role="img" aria-label="tatan"></span></small></div>` + NAV.map(item => {
    if (typeof item === 'string') return link(item);
    const [title, glyph, keys] = item, shown = keys.some(here) || localStorage.getItem('vc_nav_' + glyph) !== 'tutup';
    return `<div class="group"><button type="button" data-group="${glyph}" class="${keys.some(here) ? 'in' : ''}" aria-expanded="${shown}">${icon(glyph)}<span>${title}</span>${icon('chevron')}</button><div class="items" ${shown ? '' : 'hidden'}>${keys.map(link).join('')}</div></div>`;
  }).join('') + `<footer class="foot"><span>Powered by <img src="tatan.png" alt="" width="20" height="22"><b>tatan</b></span><small>Wirely v${VERSION}</small></footer>`;
  $('#nav a.on')?.scrollIntoView({ block: 'nearest', inline: 'center' }); // menu geser di HP: halaman aktif terlihat
  for (const toggle of $('#nav').querySelectorAll('.group > button')) toggle.onclick = () => {
    const show = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded', show);
    const box = toggle.nextElementSibling, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.getAnimations().forEach(a => a.cancel());
    if (show) { box.hidden = false; if (!still) box.animate([{ height: '0px', opacity: 0 }, { height: box.scrollHeight + 'px', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' }); }
    else if (still) box.hidden = true;
    else box.animate([{ height: box.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 220, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = () => { box.hidden = toggle.getAttribute('aria-expanded') !== 'true'; };
    localStorage.setItem('vc_nav_' + toggle.dataset.group, show ? 'buka' : 'tutup');
  };
}
