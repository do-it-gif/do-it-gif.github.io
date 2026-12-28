import { $, whileVisible, fit, crank, press, calm, C, TAU } from './util.js';
import { MAT, build, frame, loads, sweep, prepare, holeWorld, profWorld, profile } from './engine-cycloid.js';

Object.assign(MAT.pla, { E: 3000, sH: 45 }); // same values as the MATLAB check of the built joint
const BASE = { mode: 'none', dual: true, Rp: 37.5, rrp: 2.5, b: 9.5, Zo: 6, Ro: 22.5, rop: 2.6, tol: .1, housingOD: 90, wallMin: 3, shaftD: 8, lig: 2, integralEcc: true, useBrg: false, brgID: 12, brgOD: 28, brgB: 8, brgType: 'ball', Lreq: 2000, s0min: 1, share: .55, effCyc: .8, matD: 'pla', matP: 's52100', useMotor: false, basis: 'load', nIn: 300, gap: .5 };
const SETS = { built: [20, 1, .1, 3.5], first: [20, 1, 0, 3.5], stall: [20, 1, .1, 11.2], greedy: [20, 1.85, .1, 3.5] };

export function lab() {
  const cv = $('labCanvas'), S = ['lZp', 'lE', 'lC', 'lT'].map($), chips = [...document.querySelectorAll('[data-lab]')], box = $('verdict');
  let M, res, phi = .6, hold = false, stuck = false, bad = false, shake = 0;
  const say = (cls, a, b) => { box.className = 'verdict ' + cls; box.children[0].textContent = a; box.children[1].textContent = b; };
  function calc() {
    const [Zp, ecc, dr, Tout] = S.map(s => +s.value), p = prepare({ ...BASE, Zp, ecc, dr, Tout }), Zd = Zp - 1;
    $('lZpV').textContent = Zp; $('lEV').textContent = ecc.toFixed(2) + ' mm'; $('lCV').textContent = dr.toFixed(2) + ' mm'; $('lTV').textContent = Tout.toFixed(1) + ' Nm'; $('rRatio').textContent = Zp + ':1';
    M = build(p, { N: 1800, Nth: 1440 }); bad = M.errs.length > 0; stuck = !bad && dr < .05;
    if (bad) {
      res = null; M.prof = profile(Zp, p.Rp, ecc, p.rrp + dr, 1800); M.N = 1800; M.Zd = Zd; M.e = ecc;
      $('rP').textContent = $('rB').textContent = '–';
      return M.K1 >= 1 || ecc * Zp / p.Rp >= 1 ? say('bad', 'Geometry not possible', 'The eccentricity is so large that the lobes would overlap. A lower eccentricity or fewer pins would solve this.')
        : say('bad', 'Undercut profile', 'The lobe tips are sharper than the pins, so part of the tooth would be cut away. A lower eccentricity or fewer pins would solve this.');
    }
    res = sweep(M, 40); const P = res.sHmax, K = M.K1;
    $('rP').textContent = P.toFixed(0) + ' MPa'; $('rB').textContent = (res.backlash / 60).toFixed(1) + '°';
    if (dr < .05) say('bad', dr === 0 ? 'The drive jams' : 'The drive is likely to bind', dr === 0 ? 'Without clearance, every small printing error becomes interference. This happened with the first version.' : 'A gap this small cannot be held in 3D printing. The second version uses 0.1 mm.');
    else if (P > 45) say('bad', 'Contact pressure too high', `The discs see ${P.toFixed(0)} MPa, and the limit is 45. The plastic surface would be damaged. Less torque or more pins would help.`);
    else if (K < .45) say('meh', 'Low efficiency', 'The lobes are shallow, so the pins push the disc sideways more than they turn it.');
    else if (dr > .2) say('meh', 'Too much backlash', 'The drive is easy to assemble, but the position of the arm would not be accurate.');
    else say('', 'Runs within the limit', `Ratio ${Zp}:1 with a contact pressure of ${P.toFixed(0)} MPa. The limit is 45 MPa.`);
  }
  S.forEach(s => s.addEventListener('input', () => { press(chips, null); calc(); }));
  chips.forEach(b => b.addEventListener('click', () => { SETS[b.dataset.lab].forEach((v, i) => { S[i].value = v; }); press(chips, b); calc(); }));
  crank(cv, d => { if (bad) return; if (stuck) { shake = .12 * Math.sign(d); phi += d * .02; } else phi += d; }, h => { hold = h; });

  function draw(dt) {
    if (!hold && !bad && !calm) { if (stuck) { shake = Math.random() < .05 ? .1 : shake * .85; } else phi += dt * 1.5; } else shake *= .85;
    const [c, W, H] = fit(cv), s = Math.min(W, H) / 96, X = x => W / 2 + x * s, Y = y => H / 2 - y * s, p = M.p, a = phi + shake;
    const circ = (x, y, r, fill, stroke, lw = 1.5) => { c.beginPath(); c.arc(X(x), Y(y), r * s, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } };
    circ(0, 0, 46, C.teal); circ(0, 0, 38.2, '#fff');
    const F = frame(M, a * 180 / Math.PI), cols = [C.orange, C.amber];
    for (const d of F.discs.slice().reverse()) {
      c.beginPath(); for (let i = 0; i < M.N; i += 3) { const [x, y] = profWorld(M, d, i); i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)); } c.closePath();
      c.fillStyle = cols[d.k]; c.fill('evenodd'); c.strokeStyle = C.ink; c.lineWidth = 1.5; c.stroke();
      const holes = M.holes && M.holes.length ? M.holes : [];
      if (d.k === 0) for (const h of holes) { const [x, y] = holeWorld(h, d); circ(x, y, h.r, '#fff', C.ink); }
    }
    if (!bad) {
      const d = F.discs[0], L = loads(M, d, F.out, MAT.pla, MAT.s52100), hot = res.sHmax > 45;
      c.strokeStyle = hot ? '#c21807' : C.ink; for (const q of L.pins) if (q.loaded && q.F > 0) { const f = q.F / L.Fpk, l = 5 + 17 * f; c.globalAlpha = .25 + .75 * f; c.lineWidth = 1 + 4 * f; c.beginPath(); c.moveTo(X(q.cx), Y(q.cy)); c.lineTo(X(q.cx + q.vx * l), Y(q.cy + q.vy * l)); c.stroke(); } c.globalAlpha = 1;
      for (let j = 0; j < 6; j++) { const t = j / 6 * TAU + F.out; circ(p.Ro * Math.cos(t), p.Ro * Math.sin(t), 2.6, C.steel, C.ink); }
      circ(d.cx, d.cy, 14, '#dfe7e6', C.ink); circ(d.cx, d.cy, 6, C.ink); circ(0, 0, 4, '#fff'); circ(3 * Math.cos(a), 3 * Math.sin(a), .8, C.orange);
      for (const q of L.pins) circ(q.cx, q.cy, p.rrp, q.loaded && hot && q.F > L.Fpk * .6 ? '#ff4b2e' : '#eef3f2', C.ink);
    } else for (let i = 0; i < p.Zp; i++) circ(p.Rp * Math.cos(i / p.Zp * TAU), p.Rp * Math.sin(i / p.Zp * TAU), p.rrp, '#eef3f2', C.ink);
  }
  press(chips, chips[0]); calc(); whileVisible(cv, draw); new ResizeObserver(() => draw(0)).observe(cv);
}
