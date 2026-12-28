import { $, whileVisible, fit, crank, press, calm, C, TAU } from './util.js';
/* The Rheo gear set: 18/18/54 teeth, normal module 1.5, helix 20 deg, normal pressure angle 20 deg, drawn in the transverse plane. */
const D2R = Math.PI / 180, mt = 1.5 / Math.cos(20 * D2R), at = Math.atan(Math.tan(20 * D2R) / Math.cos(20 * D2R)), inv = a => Math.tan(a) - a;
function flank(z, internal) { // closed outline, tooth centred on angle 0 (for the ring: metal tooth centred on 0)
  const rp = mt * z / 2, rb = rp * Math.cos(at), ha = 1.5, hf = 1.875, ri = internal ? rp - ha : Math.max(rb, rp - hf), ro = internal ? rp + hf : rp + ha, pts = [], sg = internal ? -1 : 1;
  const half = r => Math.PI / (2 * z) + sg * (inv(at) - inv(Math.acos(Math.min(1, rb / r)))) - .004;
  for (let k = 0; k < z; k++) { const c = k / z * TAU, N = 7, L = [], R = []; for (let i = 0; i <= N; i++) { const r = internal ? ro - (ro - ri) * i / N : ri + (ro - ri) * i / N, h = Math.max(.0004, half(r)); L.push([r, c - h]); R.unshift([r, c + h]); } if (!internal && ri > rp - hf) { L.unshift([rp - hf, L[0][1]]); R.push([rp - hf, R[R.length - 1][1]]); } pts.push(...L, ...R); }
  return pts.map(([r, a]) => [r * Math.cos(a), r * Math.sin(a)]);
}
const MODES = { // speeds of sun, ring, carrier for one unit of input
  ring: { s: 1, r: 0, c: .25, big: '4 : 1', t: 'Input on the sun, output on the carrier. The table turns once for every four turns of the servo, with nearly four times the torque. This arrangement is used in Rheo.' },
  sun: { s: 0, r: 1, c: .75, big: '1.33 : 1', t: 'Input on the ring, output on the carrier. The reduction is small and the direction stays the same. This arrangement is used in automatic gearboxes.' },
  carrier: { s: 1, r: -1 / 3, c: 0, big: '3 : 1, reversed', t: 'Input on the sun, output on the ring. The planets only transfer the motion, so the ring turns in the opposite direction.' }
};
export function planetary() {
  const cv = $('gearCanvas'), chips = [...document.querySelectorAll('[data-hold]')], sun = flank(18), ring = flank(54, true), cd = mt * 18, a = { s: 0, r: 0, c: 0 };
  let mode = MODES.ring, hold = false, v = 1;
  const set = b => { mode = MODES[b.dataset.hold]; press(chips, b); $('pRatio').textContent = mode.big; $('pSay').textContent = mode.t; }; chips.forEach(b => b.addEventListener('click', () => set(b))); set(chips[0]);
  const turn = d => { a.s += d * mode.s; a.r += d * mode.r; a.c += d * mode.c; };
  crank(cv, d => turn(d * (mode === MODES.ring ? 2 : 1)), h => { hold = h; });
  function draw(dt) {
    v += ((hold || calm ? 0 : 1) - v) * Math.min(1, dt * 5); turn(dt * 1.1 * v);
    const [c, W, H] = fit(cv), s = Math.min(W, H) / 104; c.translate(W / 2, H / 2); c.scale(s, -s); c.lineJoin = 'round';
    const shape = (pts, x, y, rot, fill) => { c.save(); c.translate(x, y); c.rotate(rot); c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = .35; c.strokeStyle = C.ink; c.stroke(); c.restore(); };
    const dot = (x, y, r, f) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = f; c.fill(); };
    dot(0, 0, 50, C.teal); // ring body, then its tooth space cut out
    shape(ring, 0, 0, a.r, '#fff'); for (let i = 0; i < 6; i++) { const t = a.r + i / 6 * TAU; dot(48 * Math.cos(t), 48 * Math.sin(t), .8, '#fff'); }
    for (let i = 0; i < 3; i++) { const t = a.c + i / 3 * TAU, x = cd * Math.cos(t), y = cd * Math.sin(t); shape(sun, x, y, a.c - (a.s - a.c) + Math.PI / 18, C.amber); }
    shape(sun, 0, 0, a.s, C.orange);
    c.strokeStyle = C.ink; c.lineWidth = 5; c.lineCap = 'round'; c.globalAlpha = .92; for (let i = 0; i < 3; i++) { const t = a.c + i / 3 * TAU; c.beginPath(); c.moveTo(7 * Math.cos(t), 7 * Math.sin(t)); c.lineTo(cd * Math.cos(t), cd * Math.sin(t)); c.stroke(); } c.globalAlpha = 1;
    c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.lineWidth = 2.4; c.stroke(); for (let i = 0; i < 3; i++) { const t = a.c + i / 3 * TAU; dot(cd * Math.cos(t), cd * Math.sin(t), 1.6, '#fff'); }
    dot(4 * Math.cos(a.s), 4 * Math.sin(a.s), 1, '#fff');
  }
  whileVisible(cv, draw); new ResizeObserver(() => draw(0)).observe(cv); return { sun, ring, cd };
}
