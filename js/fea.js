import { $, press, C } from './util.js';
/* ANSYS results for the CNC gantry, solved 23 Dec 2026. Plots show gravity plus 100 N at the tool. */
const VIEWS = {
  al: ['fe-al-def', 'ANSYS total deformation of the gantry with an aluminium plate, red at the carriage', '20 mm aluminium plate. The largest deformation of the structure is 0.047 mm, at the carriage. The tool is located lower and therefore moves more.'],
  st: ['fe-st-def', 'ANSYS total deformation of the gantry with a 25 mm steel plate', '25 mm steel plate under the same load. The largest deformation is reduced to 0.014 mm. The shape is exaggerated to make the twist visible.'],
  vm: ['fe-st-vm', 'ANSYS von Mises stress in the steel gantry, almost all blue', 'Von Mises stress with the 25 mm steel plate. The maximum is 10.6 MPa, while the yield strength of the steel is 355 MPa. The plate is therefore sized by stiffness.'],
  mesh: ['fe-mesh', 'Mesh of the gantry model', 'The mesh, shown with the 20 mm steel plate. The uprights are fixed at their bolt holes, and the spindle and Z axis are represented by a 10.23 kg point mass.'],
};
const MODES = [106.0, 135.9, 250.7, 325.1, 610.2, 818.2], NEAR = .1;

export function fea() {
  const im = $('feImg'), cap = $('feCap'), tabs = [...document.querySelectorAll('[data-fe]')];
  tabs.forEach(b => b.addEventListener('click', () => { const v = VIEWS[b.dataset.fe]; im.src = `img/${v[0]}.webp`; im.alt = v[1]; cap.textContent = v[2]; press(tabs, b); }));
  press(tabs, tabs[0]);

  const s = $('rpm'), ns = 'http://www.w3.org/2000/svg', svg = $('spectrum'), X = f => 20 + f / 900 * 660, el = (n, a, t) => { const e = document.createElementNS(ns, n); for (const k in a) e.setAttribute(k, a[k]); if (t) e.textContent = t; svg.append(e); return e; };
  el('line', { x1: 20, x2: 680, y1: 150, y2: 150, stroke: C.ink, 'stroke-width': 2 });
  for (let f = 0; f <= 800; f += 200) el('text', { x: X(f), y: 176, 'text-anchor': 'middle', class: 'ax' }, f + ' Hz');
  const bars = MODES.map((f, i) => { const g = [el('rect', { x: X(f * (1 - NEAR)), width: X(f * (1 + NEAR)) - X(f * (1 - NEAR)), y: 60, height: 90, class: 'band' }), el('line', { x1: X(f), x2: X(f), y1: 60, y2: 150, stroke: C.teal, 'stroke-width': 4 })]; el('text', { x: X(f) + (i === 0 ? -8 : i === 1 ? 8 : 0), y: 50, 'text-anchor': 'middle', class: 'md' }, i + 1); return g; });
  const mk = (t, y) => { const l = el('line', { y1: y + 6, y2: 150, stroke: C.orange, 'stroke-width': 4, 'stroke-dasharray': t === 'spin' ? '6 5' : 'none' }), x = el('text', { y, 'text-anchor': 'middle', class: 'fx' }, t); return f => { l.setAttribute('x1', X(f)); l.setAttribute('x2', X(f)); x.setAttribute('x', X(f)); }; };
  const spin = mk('rotation', 24), teeth = mk('teeth', 24), shape = $('modeImg');
  const go = () => {
    const n = +s.value, f1 = n / 60, f2 = n / 30; $('rpmV').textContent = n.toLocaleString('en-US').replace(',', ' ') + ' rpm'; spin(f1); teeth(f2);
    const hits = []; let best = [9, 0];
    MODES.forEach((m, i) => { const a = Math.abs(f1 - m) / m, b = Math.abs(f2 - m) / m, d = Math.min(a, b); if (d < best[0]) best = [d, i]; if (d < NEAR) hits.push([i, b <= a ? 'The tooth frequency is ' + f2.toFixed(0) + ' Hz' : 'The rotation frequency is ' + f1.toFixed(0) + ' Hz', d]); bars[i][0].setAttribute('class', d < NEAR ? 'band hot' : 'band'); });
    hits.sort((a, b) => a[2] - b[2]);
    const v = $('rpmSay'); v.className = 'verdict' + (hits.length ? ' bad' : '');
    v.children[0].textContent = hits.length ? 'Speed to avoid' : 'Suitable speed';
    v.children[1].textContent = hits.length ? `${hits[0][1]}, within ${Math.max(1, Math.round(hits[0][2] * 100))} % of mode ${hits[0][0] + 1} at ${MODES[hits[0][0]].toFixed(0)} Hz.` : `Rotation ${f1.toFixed(0)} Hz, teeth ${f2.toFixed(0)} Hz. Both are more than 10 % away from the six modes.`;
    const k = best[1] + 1, src = `img/mode${k}.webp`; if (!shape.src.endsWith(src)) { shape.src = src; shape.alt = `ANSYS shape of vibration mode ${k}`; } $('modeCap').textContent = `Nearest mode: ${k}, ${MODES[k - 1].toFixed(1)} Hz${k === 1 ? '. The plate twists.' : '.'} The shape is exaggerated.`;
  };
  s.addEventListener('input', go); document.querySelectorAll('[data-rpm]').forEach(b => b.addEventListener('click', () => { s.value = b.dataset.rpm; go(); })); go();
}
