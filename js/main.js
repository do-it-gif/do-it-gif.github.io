import { $ } from './util.js';
import { lab } from './lab.js';
import { planetary } from './planetary.js';
import { cnc } from './cnc.js';
import { rheo } from './rheo.js';
import { fea } from './fea.js';
import { bearings } from './bearings.js';

for (const f of [lab, planetary, cnc, rheo, fea, bearings]) { try { f(); } catch (e) { console.error(f.name, e); } }

/* The address is put together on click, so simple scrapers do not find it in the page source. */
$('mail').addEventListener('click', e => {
  const a = document.createElement('a'), v = ['saimoom', 'abu'].join('.') + String.fromCharCode(64) + ['gmail', 'com'].join('.');
  a.className = 'btn'; a.href = 'mai' + 'lto:' + v; a.textContent = v; e.target.replaceWith(a); a.focus();
});

/* 3D parts load after the text; the arm waits until someone scrolls near it. */
const fail = id => e => { console.error(e); const h = document.querySelector('#' + id + ' .hint'); if (h) h.textContent = 'This part needs WebGL, which is switched off in this browser.'; };
import('./hero.js').then(m => m.hero()).catch(fail('heroStage'));
const io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) { io.disconnect(); import('./arm.js').then(m => m.arm()).catch(fail('armStage')); } }, { rootMargin: '900px' });
io.observe($('armStage'));
