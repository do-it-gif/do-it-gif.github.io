import { $, calm } from './util.js';
const BINS = [['Bio', '#7cc98f', 0], ['Metal', '#86b9ec', 90], ['Energy', '#ffb23e', 180], ['Mix', '#b9c4c6', 270], ['Empty me first', '#fff', null]];
/* [name, bin, why, drawing]. The rules follow the prompt in the Rheo repository. */
const s = 'stroke="#13211f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"';
const ITEMS = [
  ['Banana peel', 0, 'Peels are biowaste.', `<path d="M-6-34Q4-38 6-30L8-8Q34-6 38 22Q22 6 8 8Q14 28 0 40Q-4 20-8 8Q-26 8-38 26Q-34-4-8-8Z" fill="#ffd84a" ${s}/>`],
  ['Empty drink can', 1, 'Cans are metal.', `<path d="M-18-32H18L23-24V26L18 34H-18L-23 26V-24Z" fill="#dfe7e6" ${s}/><path d="M-23-10L23 8V20L-23 2Z" fill="#f2652a"/><path d="M-6-32H6" ${s}/>`],
  ['Paper coffee cup', 2, 'Coated paper cups go to energy, not bio.', `<path d="M-22-24H22L15 36H-15Z" fill="#fff" ${s}/><path d="M-26-34H26V-24H-26Z" fill="#7a4a2b" ${s}/><path d="M-20-6H20L18 14H-18Z" fill="#c79566"/>`],
  ['Broken mug', 3, 'Ceramics are mixed waste.', `<path d="M-24-26L-10-18L0-30L10-16L20-26V24Q20 32 12 32H-16Q-24 32-24 24Z" fill="#0a6c72" ${s}/><path d="M20-10Q38-10 36 6T20 16" fill="none" ${s}/>`],
  ['Half-full water bottle', 4, 'It should be emptied first. The bottle is then energy waste.', `<path d="M-7-40H7V-28Q16-22 16-12V36H-16V-12Q-16-22-7-28Z" fill="#e4eef2" ${s}/><path d="M-14.500 4H14.500V34.500H-14.500Z" fill="#6db7e8"/>`],
  ['Aluminium foil', 1, 'Foil is metal.', `<path d="M-30-6L-18-26L2-30L22-22L32-2L24 22L4 30L-20 24Z" fill="#cfd8d8" ${s}/><path d="M-18-26L-4-4L22-22M-4-4L4 30M-4-4L-30-6M10 8L24 22" fill="none" ${s}/>`],
  ['Tea bag', 0, 'Tea bags are biowaste.', `<path d="M-20-6L-10-18H12L22-6V34H-20Z" fill="#c79566" ${s}/><path d="M1-18Q4-40 24-36" fill="none" ${s}/><path d="M22-44H40V-28H22Z" fill="#7cc98f" ${s}/>`],
  ['Chip bag, foil inside', 2, 'It looks like metal, but foil-lined plastic is energy waste.', `<path d="M-24-34H24L20-22Q26 4 20 26L24 36H-24L-20 26Q-26 4-20-22Z" fill="#e2463a" ${s}/><circle r="12" cy="2" fill="#ffd84a" ${s}/>`],
  ['Empty glass jar, no lid', 3, 'Rheo has no glass bin, so glass goes to mix.', `<path d="M-16-34H16V-24Q24-20 24-10V28Q24 36 16 36H-16Q-24 36-24 28V-10Q-24-20-16-24Z" fill="#d9f0ea" fill-opacity=".8" ${s}/><path d="M-12-6V20" fill="none" ${s}/>`],
  ['Pizza box with a slice left', 4, 'The slice should be removed first. The box is then energy waste.', `<path d="M-36-20H36V32H-36Z" fill="#c79566" ${s}/><path d="M-14 20L2-10L18 20Z" fill="#ffd84a" ${s}/><circle cx="2" cy="10" r="4" fill="#e2463a"/>`]
];
export function rheo() {
  const svg = $('rheoSvg'), arc = i => `rotate(${BINS[i][2]})`;
  // printed turntable: a disc with four round bites, like the real one
  svg.innerHTML = [0, 1, 2, 3].map(i => `<g transform="${arc(i)}"><path d="M-84-92A125 125 0 0 1 84-92L58-64A86 86 0 0 0-58-64Z" fill="${BINS[i][1]}"/></g>`).join('') + '<g id="rheoTable"><path id="rheoPlate" fill="#5f7270"/><g stroke="#768a87" fill="none" stroke-width="2"><circle r="22"/><circle r="36"/><circle r="50"/></g></g><g id="rheoItem"></g>' + [[0, -99], [105, 4], [0, 110], [-105, 4]].map(([x, y], i) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Instrument,sans-serif" font-weight="600" font-size="12" fill="#13211f">${BINS[i][0]}</text>`).join('');
  const p = []; for (let a = 0; a < 360; a += 2) { const t = a * Math.PI / 180, dx = Math.cos(t), dy = Math.sin(t); let r = 82; for (let k = 0; k < 4; k++) { const u = (45 + 90 * k) * Math.PI / 180, cx = 98 * Math.cos(u), cy = 98 * Math.sin(u), b = dx * cx + dy * cy, D = b * b - (98 * 98 - 38 * 38); if (b > 0 && D > 0) r = Math.min(r, b - Math.sqrt(D)); } p.push((r * dx).toFixed(1) + ' ' + (r * dy).toFixed(1)); }
  $('rheoPlate').setAttribute('d', 'M' + p.join('L') + 'Z');
  const table = $('rheoTable'), item = $('rheoItem'), start = $('gStart'); let q = [], n = 0, ok = 0, time = 0, t0 = 0, live = false, rot = 0, focus = false; // focus: keep keyboard users inside the game
  const btns = BINS.map(([name, col], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.style.setProperty('--c', col); b.disabled = true; b.addEventListener('click', e => { focus = e.detail === 0; pick(i); }); $('gBins').append(b); return b; });
  const enable = v => { live = v; btns.forEach(b => { b.disabled = !v; }); };
  const show = i => { item.innerHTML = ITEMS[i][3]; };
  show(0);
  function next() { if (n === 7) return end(); const i = q[n]; show(i); $('gItem').textContent = ITEMS[i][0]; enable(true); if (focus) btns[0].focus(); t0 = performance.now(); }
  function pick(b) {
    if (!live) return; enable(false); const it = ITEMS[q[n]], good = b === it[1]; time += (performance.now() - t0) / 1000; ok += good; n++;
    $('gSay').textContent = (good ? 'Correct. ' : `The correct choice is "${BINS[it[1]][0]}". `) + it[2];
    if (calm) item.innerHTML = '';
    else if (it[1] < 4) { rot += 90; table.style.transform = `rotate(${rot}deg)`; const a = BINS[it[1]][2] * Math.PI / 180; item.animate([{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 1, offset: .3 }, { transform: `translate(${Math.sin(a) * 100}px,${-Math.cos(a) * 100}px) scale(.3)`, opacity: 0 }], { duration: 600, easing: 'ease-in', fill: 'forwards' }); }
    else item.animate([0, -9, 9, -7, 7, 0].map(d => ({ transform: `rotate(${d}deg)` })), { duration: 500 });
    setTimeout(() => { item.getAnimations().forEach(a => a.cancel()); next(); }, good ? 1000 : 2300);
  }
  function end() {
    item.innerHTML = ''; const avg = time / 7; $('gItem').textContent = `${ok} of 7 correct, ${avg.toFixed(1)} s per item`;
    $('gSay').textContent = ok === 7 && avg < 1.1 ? 'All correct, and as fast as Rheo, which recognises an item in 0.5 to 1.1 s.' : ok === 7 ? 'All correct. Rheo recognises an item in 0.5 to 1.1 s.' : 'Sorting is not always simple, which is why the bin was built.';
    start.hidden = false; start.textContent = 'Go again'; if (focus) start.focus();
  }
  start.addEventListener('click', e => { focus = e.detail === 0; q = ITEMS.map((_, i) => i).sort(() => Math.random() - .5).slice(0, 7); n = ok = time = 0; start.hidden = true; $('gSay').textContent = 'Keys 1 to 5 can also be used.'; next(); });
  addEventListener('keydown', e => { if (live && !e.ctrlKey && !e.metaKey && !e.altKey && e.key >= '1' && e.key <= '5') pick(+e.key - 1); });
}
