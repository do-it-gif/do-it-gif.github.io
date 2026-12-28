import { $, whileVisible, fit, calm, C } from './util.js';
/* Tool-tip deflection from ANSYS, 100 N vertical force, gravity subtracted (23 Dec 2026).
   The model is linear, so an upward cutting force gives the same size as the downward one that was solved.
   UP and OUT split the total with the ratio from the plate calculation: 0.0198 mm up, 0.0131 mm out. */
const P = [{ d: .0651, t: 20, w: 13, c: '#c9d6d6', n: 'The limit is exceeded three times over. The beam twists, and the tool moves with it.' }, { d: .0257, t: 20, w: 17, c: '#8fa3a3', n: 'Steel is about three times stiffer than aluminium. The result is close, but still above 0.02 mm.' }, { d: .0175, t: 25, w: 20, c: '#8fa3a3', n: 'The deflection stays below 0.02 mm. This plate was selected. It adds 6 kg compared with aluminium.' }];
const LIMIT = .02, MAG = 1000, ARM = 230, UP = .834, OUT = .552; // ARM: tool below the beam in the drawing
export function cnc() {
  const cv = $('cncCanvas'), b = $('push'); let pl = P[0], on = false, x = 0, v = 0, said = '', kept = null;
  const say = s => { if (s !== said) $('cncSay').textContent = said = s; };
  document.querySelectorAll('[name=plate]').forEach(i => { if (i.checked) pl = P[+i.value]; i.addEventListener('change', () => { pl = P[+i.value]; say('Plate changed. Apply the load again.'); }); });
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
    
    const head = ghost => { // beam, plate, slide, spindle; origin = beam centre
      const bx = (x, y, w, h, f, r) => { c.beginPath(); c.roundRect(x, y, w, h, r || 2); if (ghost) c.stroke(); else { c.fillStyle = f; c.fill(); } };
      bx(-66, -52, pl.t * 1.1, 104, pl.c); bx(-66 + pl.t * 1.1, -48, 22, 22, '#e4eef2'); bx(-66 + pl.t * 1.1, 26, 22, 22, '#e4eef2'); bx(-66 + pl.t * 1.1, -8, 16, 16, C.steel); bx(-20, -58, 14, 122, '#13211f'); bx(-6, -80, 12, 196, '#c9d6d6'); bx(8, 0, 64, 118, C.orange, 5); bx(22, 118, 36, 22, '#13211f'); bx(34, 140, 12, 90, '#e4eef2', 1);
    };
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; if (Math.abs(x) > .002) head(true);
    const th = x * OUT * MAG / ARM; c.save(); c.translate(0, -(x * UP * MAG - 40 * th)); c.rotate(-th); head(false); c.restore();
    const L = LIMIT * MAG; c.beginPath(); c.arc(40, 230, L, 0, 7); c.fillStyle = 'rgba(255,255,255,.16)'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.setLineDash([5, 4]); c.stroke(); c.setLineDash([]);
    const px0 = 40 + x * OUT * MAG, py0 = 230 - x * UP * MAG; c.beginPath(); c.arc(px0, py0, 4.5, 0, 7); c.fillStyle = C.amber; c.fill();
    if (on) { const ty = py0 + 12; c.strokeStyle = c.fillStyle = C.amber; c.lineWidth = 7; c.beginPath(); c.moveTo(px0, ty + 62); c.lineTo(px0, ty + 20); c.stroke(); c.beginPath(); c.moveTo(px0, ty); c.lineTo(px0 - 13, ty + 24); c.lineTo(px0 + 13, ty + 24); c.fill(); }
    const px = Math.max(14, 13 / s); c.fillStyle = '#fff'; c.font = `600 ${px}px Instrument, sans-serif`; c.fillText('Limit 0.02 mm', 100, 212); if (on) c.fillText('100 N', px0 + 18, py0 + 66);
    c.fillStyle = '#c5dcdb'; c.font = `${px}px Instrument, sans-serif`; c.fillText('Side view, movement magnified 1000 times.', -190, 318);
  }
  whileVisible(cv, draw); new ResizeObserver(() => draw(0)).observe(cv);
}
