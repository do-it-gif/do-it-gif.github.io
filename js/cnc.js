import { $, whileVisible, fit, calm, C } from './util.js';
/* Tool-tip deflection from ANSYS, 100 N side force, gravity subtracted (23 Dec 2026). */
const P = [{ d: .0651, t: 20, w: 13, c: '#c9d6d6', n: 'Three times over the limit. The beam twists and the tool swings with it.' }, { d: .0257, t: 20, w: 17, c: '#8fa3a3', n: 'Steel is about three times stiffer than aluminium. Close, but still over 0.02 mm.' }, { d: .0175, t: 25, w: 20, c: '#8fa3a3', n: 'Under 0.02 mm. This is the one I chose, at 6 kg more than aluminium.' }];
const LIMIT = .02, MAG = 1500, ARM = 230; // ARM: tool below the beam, mm
export function cnc() {
  const cv = $('cncCanvas'), b = $('push'); let pl = P[0], on = false, x = 0, v = 0, said = '', kept = null;
  const say = s => { if (s !== said) $('cncSay').textContent = said = s; };
  document.querySelectorAll('[name=plate]').forEach(i => { if (i.checked) pl = P[+i.value]; i.addEventListener('change', () => { pl = P[+i.value]; say('Now push it again.'); }); });
  const set = s => { on = s; if (s) say(pl.n); };
  b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); set(true); }); for (const n of ['pointerup', 'pointercancel', 'blur']) b.addEventListener(n, () => set(false));
  b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } }); b.addEventListener('keyup', () => set(false)); b.addEventListener('contextmenu', e => e.preventDefault());
  function draw(dt) {
    for (let i = 0; i < 4; i++) { const h = dt / 4; v += ((on ? pl.d : 0) - x) * pl.w * pl.w * h - 2 * (calm ? 1 : .13) * pl.w * v * h; x += v * h; }
    if (Math.abs(v) < 1e-5 && Math.abs((on ? pl.d : 0) - x) < 1e-5) { x = on ? pl.d : 0; v = 0; }
    const txt = Math.abs(x).toFixed(4); if (txt !== kept) $('cncNow').textContent = kept = txt;
    const [c, W, H] = fit(cv), s = Math.min(W / 440, H / 420), X0 = W / 2 - 10 * s, Y0 = 92 * s; c.translate(X0, Y0); c.scale(s, s); c.lineJoin = 'round';
    const box = (x, y, w, h, f, r = 2) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = f; c.fill(); };
    // bed, workpiece, upright
    box(-190, 262, 400, 26, '#0c6a70'); box(-190, 292, 400, 4, '#3d8a8e'); box(-26, 240, 100, 22, '#c9d6d6'); box(-128, -62, 62, 324, '#0c6a70', 4);
    // tolerance band at the tool tip
    const L = LIMIT * MAG; c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(40 - L, 150, 2 * L, 90); c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.setLineDash([5, 4]); for (const k of [-L, L]) { c.beginPath(); c.moveTo(40 + k, 150); c.lineTo(40 + k, 240); c.stroke(); } c.setLineDash([]);
    const head = ghost => { // beam, plate, slide, spindle; origin = beam centre
      const bx = (x, y, w, h, f, r) => { c.beginPath(); c.roundRect(x, y, w, h, r || 2); if (ghost) c.stroke(); else { c.fillStyle = f; c.fill(); } };
      bx(-66, -52, pl.t * 1.1, 104, pl.c); bx(-66 + pl.t * 1.1, -48, 22, 22, '#e4eef2'); bx(-66 + pl.t * 1.1, 26, 22, 22, '#e4eef2'); bx(-66 + pl.t * 1.1, -8, 16, 16, C.steel); bx(-20, -58, 14, 122, '#13211f'); bx(-6, -80, 12, 196, '#c9d6d6'); bx(8, 0, 64, 118, C.orange, 5); bx(22, 118, 36, 22, '#13211f'); bx(34, 140, 12, 90, '#e4eef2', 1);
    };
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; if (Math.abs(x) > .002) head(true);
    c.save(); c.rotate(-x * MAG / ARM); head(false); c.restore();
    if (on) { const tx = 40 + x * MAG * .75, ty = 196; c.strokeStyle = c.fillStyle = C.amber; c.lineWidth = 7; c.beginPath(); c.moveTo(tx - 112, ty); c.lineTo(tx - 34, ty); c.stroke(); c.beginPath(); c.moveTo(tx - 12, ty); c.lineTo(tx - 36, ty - 13); c.lineTo(tx - 36, ty + 13); c.fill(); }
    const px = Math.max(14, 13 / s); c.fillStyle = '#fff'; c.font = `600 ${px}px Instrument, sans-serif`; c.fillText('Dashed: ±0.02 mm', 84, 255); if (on) c.fillText('100 N', -58, 190);
    c.fillStyle = '#c5dcdb'; c.font = `${px}px Instrument, sans-serif`; c.fillText('Side view. Movement magnified 1500 times.', -190, 318);
  }
  whileVisible(cv, draw); new ResizeObserver(() => draw(0)).observe(cv);
}
