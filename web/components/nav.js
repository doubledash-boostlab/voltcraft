import { $ } from '../core/dom.js';
import { VERSION } from '../version.js';
import { icon } from './icon.js';
import { TITLES, PAIRS, MENU, NAV } from './menu.js';

export function drawNav(name) {
  const here = k => k === name || PAIRS.some(p => p[0] === k && p[1] === name);
  const link = k => `<a href="#/${k}" title="${MENU[k] || TITLES[k]}" class="${here(k) ? 'on' : ''}" ${here(k) ? 'aria-current="page"' : ''}>${icon(k === 'brand' ? 'brand_item' : k)}<span>${MENU[k] || TITLES[k]}</span></a>`;
  $('#nav').innerHTML = `<div class="brand"><img class="mark" src="icon.svg" alt="" width="34" height="34"><span>Wirely</span><button type="button" class="mini" aria-label="Ciutkan menu" title="Ciutkan menu">${icon('kembali')}</button></div>` + NAV.map(item => {
    if (typeof item === 'string') return link(item);
    const [title, glyph, keys] = item, shown = keys.some(here) || localStorage.getItem('vc_nav_' + glyph) !== 'tutup';
    return `<div class="group"><button type="button" data-group="${glyph}" class="${keys.some(here) ? 'in' : ''}" aria-expanded="${shown}">${icon(glyph)}<span>${title}</span>${icon('chevron')}</button><div class="items" ${shown ? '' : 'hidden'}>${keys.map(link).join('')}</div></div>`;
  }).join('') + `<footer class="foot"><span>Powered by <img src="tatan.png" alt="" width="20" height="22"><b>tatan</b></span><small>Wirely v${VERSION}</small></footer>`;
  // menu ciut: hanya ikon, nama muncul sebagai tooltip; pilihannya diingat di browser ini
  const fold = $('#nav .mini');
  const setMini = mini => {
    document.body.classList.toggle('nav-mini', mini);
    fold.setAttribute('aria-pressed', mini);
    fold.title = mini ? 'Lebarkan menu' : 'Ciutkan menu';
    fold.setAttribute('aria-label', fold.title);
  };
  setMini(localStorage.getItem('vc_nav_mini') === 'ya');
  fold.onclick = () => {
    const mini = !document.body.classList.contains('nav-mini');
    localStorage.setItem('vc_nav_mini', mini ? 'ya' : 'tidak');
    setMini(mini);
  };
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
