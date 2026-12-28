// Solver taken from my Cycloidal Drive Designer v4 (geometry, load sharing, Hertz contact).
// [R2] Shin & Kwon, Mech. Mach. Theory 41 (2006) 596-616. [R3] Blagojevic et al., J. Mech. Des. 133 (2011) 085001. [R4] Johnson, Contact Mechanics (1985), ch. 4.
const TAU = 2 * Math.PI, R2D = 180 / Math.PI;
const MAT = {
  pla:   { n: "PLA (FDM printed)",      E: 3500,   nu: .36, sy: 40,   su: 50,   ro: 6,  sH: 30, rho: 1.24 },
  petg:  { n: "PETG (FDM printed)",     E: 2000,   nu: .38, sy: 35,   su: 45,   ro: 6,  sH: 25, rho: 1.27 },
  pa12:  { n: "PA12 (SLS/MJF)",         E: 1700,   nu: .39, sy: 45,   su: 48,   ro: 5,  sH: 30, rho: 1.01 },
  pom:   { n: "POM-C (machined)",       E: 2800,   nu: .35, sy: 65,   su: 66,   ro: 6,  sH: 45, rho: 1.41 },
  al7075:{ n: "Al 7075-T6",             E: 71700,  nu: .33, sy: 503,  su: 572,  ro: 18, sH: 350, rho: 2.81 },
  c42:   { n: "42CrMo4 Q+T",            E: 210000, nu: .30, sy: 900,  su: 1100, ro: 12, sH: 900, rho: 7.85 },
  s52100:{ n: "52100 / GCr15 hardened", E: 210000, nu: .30, sy: 1700, su: 2000, ro: 15, sH: 1800, rho: 7.81 }
};
const rot = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };

/* ---------- kinematics ---------- */
function ratios(p) {
  const Zd = p.Zp - 1;
  if (p.mode === "planet") { const pre = 1 + p.Nr / p.Ns; return { pre, cyc: Zd, total: pre * Zd, dir: -1, eta: p.effPre * p.effCyc }; }
  if (p.mode === "rv") { const total = 1 + (p.Z2 / p.Z1) * p.Zp; return { pre: p.Z2 / p.Z1, cyc: Zd, total, dir: 1, eta: p.effPre * p.effCyc }; } // [R8]
  return { pre: 1, cyc: Zd, total: Zd, dir: -1, eta: p.effCyc };
}
function totalRatioFor(p, Zp) { return ratios({ ...p, Zp }).total; }
const motorNmax = pts => pts.length ? pts[pts.length - 1][0] : 0;
/* operating point: design torque used for every stress/life check */
function opPoint(p) {
  const r = ratios(p), nOut = p.nIn / r.total;
  if (!p.useMotor) return { r, nIn: p.nIn, nOut, Tm: p.Tout / (r.total * r.eta), Tav: p.Tout, Tdes: p.Tout, Tpk: p.Tout, margin: Infinity, Pout: p.Tout * nOut * TAU / 60 };
  const pts = motorPts(p), Tm = motorT(pts, p.nIn), Tav = Tm * r.total * r.eta, Tpk = Math.max(0, ...pts.map(q => q[1])) * r.total * r.eta;
  const Tdes = p.basis === "peak" ? Tpk : p.basis === "load" ? p.Tout : Tav;
  return { r, nIn: p.nIn, nOut, Tm, Tav, Tdes, Tpk, margin: p.Tout > 0 ? Tav / p.Tout : Infinity, Pout: Tav * nOut * TAU / 60, pts };
}
function prepare(p) { const q = { ...p }; q.op = opPoint(q); q.Tdes = q.op.Tdes; return q; }
/* ---------- profile [R2]: local disc frame, origin = disc centre ---------- */
function profile(Zp, Rp, e, rg, N) {
  const X = new Float64Array(N), Y = new Float64Array(N), k = Rp / (e * Zp);
  for (let i = 0; i < N; i++) {
    const t = i / N * TAU, a = (1 - Zp) * t, psi = Math.atan2(Math.sin(a), k - Math.cos(a));
    X[i] = Rp * Math.cos(t) - e * Math.cos(Zp * t) - rg * Math.cos(t + psi);
    Y[i] = Rp * Math.sin(t) - e * Math.sin(Zp * t) - rg * Math.sin(t + psi);
  }
  return { X, Y, N };
}
function curvature(P) { // signed curvature, + = convex for CCW curve
  const { X, Y, N } = P, K = new Float64Array(N);
  let A = 0;
  for (let i = 0; i < N; i++) { const j = (i + 1) % N; A += X[i] * Y[j] - X[j] * Y[i]; }
  const sg = A >= 0 ? 1 : -1;
  for (let i = 0; i < N; i++) {
    const m = (i - 1 + N) % N, q = (i + 1) % N;
    const dx = (X[q] - X[m]) / 2, dy = (Y[q] - Y[m]) / 2, ddx = X[q] - 2 * X[i] + X[m], ddy = Y[q] - 2 * Y[i] + Y[m];
    K[i] = sg * (dx * ddy - dy * ddx) / Math.pow(dx * dx + dy * dy, 1.5);
  }
  return { K, area: Math.abs(A) / 2 };
}
function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / L));
  return Math.hypot(px - ax - t * vx, py - ay - t * vy);
}
function nearest(P, qx, qy, w) { // windowed search around polar angle (profile param t ≈ polar angle)
  const { X, Y, N } = P;
  let i0 = Math.round(Math.atan2(qy, qx) / TAU * N); i0 = ((i0 % N) + N) % N;
  let best = Infinity, bi = i0;
  for (let j = -w; j <= w; j++) { const i = (i0 + j + N) % N, d = (X[i] - qx) ** 2 + (Y[i] - qy) ** 2; if (d < best) { best = d; bi = i; } }
  const a = (bi - 1 + N) % N, b = (bi + 1) % N;
  return { d: Math.min(segDist(qx, qy, X[a], Y[a], X[bi], Y[bi]), segDist(qx, qy, X[bi], Y[bi], X[b], Y[b])), i: bi };
}
const eta = m => (1 - m.nu * m.nu) / m.E;
const hertz = (F, sumK, b, m1, m2) => sumK <= 0 ? Infinity : Math.sqrt(F * sumK / (Math.PI * b * (eta(m1) + eta(m2)))); // [R4] line contact, MPa

/* ---------- model ---------- */
function build(p, opt = {}) {
  const N = opt.N || 2880, Zd = p.Zp - 1, e = p.ecc, rg = p.rrp + p.dr;
  const errs = [], warns = [], rv = p.mode === "rv";
  const K1 = e * p.Zp / p.Rp, pitch = TAU * p.Rp / p.Zp;
  if (!(p.Zp >= 6 && Number.isInteger(p.Zp))) errs.push("Ring pin count Zp must be an integer ≥ 6.");
  if (!(e > 0)) errs.push("Eccentricity must be > 0.");
  if (K1 >= 1) errs.push(`K1 = e·Zp/Rp = ${K1.toFixed(3)} ≥ 1: the cycloid becomes a looped (prolate) curve. Reduce e or Zp, or increase Rp.`);
  if (2 * p.rrp >= pitch) errs.push(`Ring pins overlap: pin Ø${(2 * p.rrp).toFixed(2)} ≥ pin pitch ${pitch.toFixed(2)} mm.`);
  const wall = p.housingOD / 2 - (p.Rp + p.rrp);
  if (wall <= 0) errs.push(`Housing OD too small: ring pins reach R=${(p.Rp + p.rrp).toFixed(2)} mm.`);
  else if (wall < p.wallMin) warns.push(`Housing wall behind pins ${wall.toFixed(2)} mm < minimum ${p.wallMin} mm.`);
  if (rv && p.Ncrank < 2) errs.push("RV layout needs at least 2 crankshafts.");
  if (p.mode === "planet") {
    const Np = (p.Nr - p.Ns) / 2;
    if (!Number.isInteger(Np) || Np < 6) errs.push(`Planet teeth (Nr−Ns)/2 = ${Np} must be an integer ≥ 6.`);
    else {
      if (!Number.isInteger((p.Ns + p.Nr) / p.Nplan)) errs.push(`Planetary will not assemble with equal spacing: (Ns+Nr)/n = ${((p.Ns + p.Nr) / p.Nplan).toFixed(2)} is not an integer [R5].`);
      if (Np + 2 >= (p.Ns + Np) * Math.sin(Math.PI / p.Nplan)) errs.push("Planets collide (adjacency condition Np+2 < (Ns+Np)·sin(π/n) fails) [R5].");
    }
  }
  if (errs.length) return { p, errs, warns };

  const prof = profile(p.Zp, p.Rp, e, rg, N), th = profile(p.Zp, p.Rp, e, 0, opt.Nth || 1440);
  const kap = curvature(prof).K, kth = curvature(th).K;
  let rhoConv = Infinity;
  for (let i = 0; i < th.N; i++) if (kth[i] > 0) rhoConv = Math.min(rhoConv, 1 / kth[i]);
  if (rhoConv <= rg) errs.push(`Undercut: generating pin radius ${rg.toFixed(3)} mm ≥ min convex curvature radius of the theoretical cycloid ${rhoConv.toFixed(3)} mm. Reduce pin radius or K1.`);
  const rootR = p.Rp - rg - e, tipR = p.Rp - rg + e;

  if (opt.ringOnly) return { p, errs, warns, N, Zd, e, rg, K1, pitch, wall, prof, th, kap, kth, rhoConv, rootR, tipR, holes: [], rv, rat: ratios(p), w: Math.ceil(N / p.Zp) + 4 };
  // disc holes in the disc body frame (aligned with output)
  const holes = [];
  const holeR = rv ? p.brgOD / 2 : p.rop + e + p.tol;
  if (rv) {
    holes.push({ x: 0, y: 0, r: p.shaftD / 2 + e + 0.5, kind: "shaft clearance" });
    for (let k = 0; k < p.Ncrank; k++) holes.push({ x: p.Ro * Math.cos(k / p.Ncrank * TAU), y: p.Ro * Math.sin(k / p.Ncrank * TAU), r: holeR, kind: "crank bearing bore" });
  } else {
    holes.push({ x: 0, y: 0, r: p.brgOD / 2, kind: "eccentric bearing bore" });
    for (let k = 0; k < p.Zo; k++) holes.push({ x: p.Ro * Math.cos(k / p.Zo * TAU), y: p.Ro * Math.sin(k / p.Zo * TAU), r: holeR, kind: "output pin hole" });
  }
  let minLig = Infinity, ligWhere = "";
  for (const h of holes) { const L = rootR - (Math.hypot(h.x, h.y) + h.r); if (L < minLig) { minLig = L; ligWhere = h.kind + " ↔ disc root"; } }
  for (let a = 0; a < holes.length; a++) for (let b = a + 1; b < holes.length; b++) {
    const L = Math.hypot(holes[a].x - holes[b].x, holes[a].y - holes[b].y) - holes[a].r - holes[b].r;
    if (L < minLig) { minLig = L; ligWhere = holes[a].kind + " ↔ " + holes[b].kind; }
  }
  if (minLig <= 0) errs.push(`Disc holes overlap or break through (${ligWhere}, ligament ${minLig.toFixed(2)} mm). Change Ro, hole/bearing size or e.`);
  else if (minLig < p.lig) warns.push(`Thin ligament ${minLig.toFixed(2)} mm at ${ligWhere} (< ${p.lig} mm).`);

  if (K1 < 0.45 || K1 > 0.85) warns.push(`K1 = ${K1.toFixed(3)} outside the usual 0.45–0.85 band (low K1: weak lobes / high pressure angle; high K1: sharp lobes, undercut risk).`);
  if (p.dr <= 0) warns.push("Profile clearance Δr = 0: any manufacturing error becomes interference. Use ≥ 0.01 mm (machined) or 0.05–0.15 mm (FDM).");
  const nHoleSym = rv ? p.Ncrank : p.Zo;
  let discNote = "single disc";
  if (p.dual) {
    if (Zd % 2 === 1 && nHoleSym % 2 === 0) discNote = "Disc 2 = disc 1 flipped/rotated 180° (Zd odd, even hole count) — one part number.";
    else { discNote = `Disc 2 is a DIFFERENT part: profile indexed −180/Zd = ${(-180 / Zd).toFixed(3)}° relative to its holes (export gives both).`; warns.push("Dual disc with " + (Zd % 2 === 0 ? "even Zd" : "odd hole count") + ": the two discs are not interchangeable. Use odd Zd + even hole count for one part number."); }
  }
  if (p.useBrg && p.brgB > p.b) warns.push(`Bearing ${p.brgName} width ${p.brgB} mm > disc thickness ${p.b} mm.`);
  if (!rv && !p.integralEcc && p.brgID / 2 < p.shaftD / 2 + e) warns.push(`Eccentric cam (bearing ID ${p.brgID}) cannot be a sleeve over the Ø${p.shaftD} shaft: needs bearing ID ≥ shaft Ø + 2e = ${(p.shaftD + 2 * e).toFixed(2)} mm, or an integral eccentric shaft.`);
  if (rv && p.Ro - holeR < p.shaftD / 2 + e + 0.5) warns.push("Crank bores encroach on the input shaft clearance.");
  return { p, errs, warns, N, Zd, e, rg, K1, pitch, wall, prof, th, kap, kth, rhoConv, rootR, tipR, holes, holeR, minLig, discNote, rat: ratios(p), rv,
    w: Math.ceil(N / p.Zp) + 4 };
}

/* ---------- one crank position ---------- */
function frame(M, phiDeg) {
  const p = M.p, phi = phiDeg / R2D, out = -phi / M.Zd; // output (= disc 1 spin) [R2]
  const discs = [];
  const nd = p.dual ? 2 : 1;
  for (let k = 0; k < nd; k++) {
    const crank = phi + k * Math.PI;
    discs.push({ k, crank, spin: -crank / M.Zd, cx: M.e * Math.cos(crank), cy: M.e * Math.sin(crank), holeSpin: out });
  }
  return { phi, out, discs };
}
const holeWorld = (h, d) => { const [x, y] = rot(h.x, h.y, d.holeSpin); return [x + d.cx, y + d.cy]; };
const profWorld = (M, d, i) => { const [x, y] = rot(M.prof.X[i], M.prof.Y[i], d.spin); return [x + d.cx, y + d.cy]; };

/* ---------- loads on one disc [R3] ---------- */
const discTorque = p => Math.max(0, p.Tdes) * 1000 * (p.dual ? p.share : 1); // N·mm per disc
function loads(M, d, out, matD, matP, ringOnly) {
  const p = M.p, Zp = p.Zp, e = M.e;
  const Td = discTorque(p);
  const ux = Math.cos(d.crank), uy = Math.sin(d.crank), Px = e * Zp * ux, Py = e * Zp * uy; // pitch point
  const pins = []; let S = 0, clrMin = Infinity;
  for (let i = 0; i < Zp; i++) {
    const a = i / Zp * TAU, cx = p.Rp * Math.cos(a), cy = p.Rp * Math.sin(a);
    const [lx, ly] = rot(cx - d.cx, cy - d.cy, -d.spin), nr = nearest(M.prof, lx, ly, M.w);
    const clr = nr.d - p.rrp; if (clr < clrMin) clrMin = clr;
    let vx = Px - cx, vy = Py - cy; const vl = Math.hypot(vx, vy); vx /= vl; vy /= vl;
    const m = (cx - d.cx) * vy - (cy - d.cy) * vx; // moment arm (signed) about disc centre
    const loaded = m < 0, l = Math.abs(m);
    if (loaded) S += l * l;
    const alpha = Math.acos(Math.min(1, l / Math.hypot(cx - d.cx, cy - d.cy))) * R2D;
    pins.push({ i, cx, cy, vx, vy, l, loaded, alpha, kap: M.kap[nr.i], clr, F: 0, sH: 0 });
  }
  const rd = e * M.Zd; const Fmax = S > 0 ? Td * rd / S : 0;
  let Fx = 0, Fy = 0, sHmax = 0, Fpk = 0, aMax = 0, Fsum = 0;
  for (const q of pins) if (q.loaded) {
    q.F = Fmax * q.l / rd; q.sH = hertz(q.F, 1 / p.rrp + q.kap, p.b, matD, matP);
    Fx += q.F * q.vx; Fy += q.F * q.vy; sHmax = Math.max(sHmax, q.sH); Fpk = Math.max(Fpk, q.F);
    aMax += q.F * q.alpha; Fsum += q.F;
  }
  aMax = Fsum ? aMax / Fsum : 0;
  const res = { pins, Fpk, sHmax, aMax, clrMin, Px, Py, ringFx: Fx, ringFy: Fy, outPins: [], Qpk: 0, sHo: 0, sb: 0, brg: 0, brgEach: [] };
  if (ringOnly) return res;
  if (M.rv) { // crank bearings supply net force + torque, shared equally [approx]
    for (let k = 0; k < p.Ncrank; k++) {
      const a = k / p.Ncrank * TAU + d.holeSpin, ft = Td / (p.Ncrank * p.Ro);
      const fx = -Fx / p.Ncrank - ft * Math.sin(a), fy = -Fy / p.Ncrank + ft * Math.cos(a);
      res.brgEach.push(Math.hypot(fx, fy));
    }
    res.brg = Math.max(...res.brgEach);
  } else { // output pins: force on disc always along −ê (hole centre − pin centre = e·ê)
    let S2 = 0; const op = [];
    for (let j = 0; j < p.Zo; j++) {
      const a = j / p.Zo * TAU + out, x = p.Ro * Math.cos(a), y = p.Ro * Math.sin(a);
      const l = -(x * uy - y * ux); op.push({ j, x, y, l: Math.max(0, l), Q: 0 }); if (l > 0) S2 += l * l;
    }
    const Qmax = S2 > 0 ? Td * p.Ro / S2 : 0; let Qs = 0;
    for (const o of op) { o.Q = Qmax * o.l / p.Ro; Qs += o.Q; res.Qpk = Math.max(res.Qpk, o.Q); }
    res.outPins = op;
    res.sHo = hertz(res.Qpk, 1 / p.rop - 1 / M.holeR, p.b, matD, matP);
    const arm = p.gap + (p.dual ? 1.5 : 0.5) * p.b; // cantilever: support → far disc mid-plane
    res.sb = 32 * res.Qpk * arm / (Math.PI * (2 * p.rop) ** 3);
    res.brg = Math.hypot(-(Fx - Qs * ux), -(Fy - Qs * uy));
  }
  return res;
}

/* ---------- full sweep ---------- */
function sweep(M, S) {
  const p = M.p, mD = MAT[p.matD], mP = MAT[p.matP];
  const phis = [], sH = [], Fp = [], brg = [], Qp = [], aM = [];
  let clrMin = Infinity, clrMax = -Infinity, holeClrMin = Infinity;
  for (let s = 0; s < S; s++) {
    const phi = s / S * 360, f = frame(M, phi);
    let L1 = null;
    for (const d of f.discs) {
      const L = loads(M, d, f.out, mD, mP);
      if (!L1) L1 = L; // disc 2 is the same load history shifted 180°
      for (const q of L.pins) { clrMin = Math.min(clrMin, q.clr); clrMax = Math.max(clrMax, q.clr); }
      if (!M.rv) for (let j = 0; j < p.Zo; j++) { // real check of hole vs pin positions
        const h = M.holes[j + 1], [hx, hy] = holeWorld(h, d), a = j / p.Zo * TAU + f.out;
        holeClrMin = Math.min(holeClrMin, h.r - p.rop - Math.hypot(hx - p.Ro * Math.cos(a), hy - p.Ro * Math.sin(a)));
      }
    }
    phis.push(phi); sH.push(L1.sHmax); Fp.push(L1.Fpk); brg.push(L1.brg); Qp.push(L1.Qpk); aM.push(L1.aMax);
  }
  return finish(M, { phis, sH, Fp, brg, Qp, aM, clrMin, clrMax, holeClrMin });
}
function finish(M, R) { // shared by sweep() and the optimizer
  const p = M.p, mD = MAT[p.matD], mP = MAT[p.matP], op = p.op || opPoint(p), r = op.r;
  const pexp = p.brgType === "roller" ? 10 / 3 : 3, S = R.brg.length, mx = a => Math.max(...a);
  const Peq = Math.pow(R.brg.reduce((a, b) => a + b ** pexp, 0) / S, 1 / pexp), Pmax = mx(R.brg);
  const nOut = p.nIn / r.total;
  const nRel = M.rv ? p.Zp * nOut : (p.nIn / r.pre) * p.Zp / M.Zd; // bearing relative speed [R6]
  let L10h = Infinity, s0 = Infinity, Creq = 0, C0req = p.s0min * Pmax / 1000;
  if (nRel > 0) Creq = Peq * Math.pow(p.Lreq * 60 * nRel / 1e6, 1 / pexp) / 1000; // kN
  if (p.useBrg) { if (nRel > 0 && Peq > 0) L10h = 1e6 / (60 * nRel) * Math.pow(p.brgC * 1000 / Peq, pexp); s0 = Pmax > 0 ? p.brgC0 * 1000 / Pmax : Infinity; }
  const QpkMax = M.rv ? 0 : mx(R.Qp);
  const sHo = M.rv ? 0 : hertz(QpkMax, 1 / p.rop - 1 / M.holeR, p.b, mD, mP);
  const sb = M.rv ? 0 : 32 * QpkMax * (p.gap + (p.dual ? 1.5 : 0.5) * p.b) / (Math.PI * (2 * p.rop) ** 3);
  const sHall = Math.min(mD.sH, mP.sH), sHmax = mx(R.sH);
  const SF = { ring: sHmax > 0 ? sHall / sHmax : Infinity, outH: M.rv || !(sHo > 0) ? Infinity : sHall / sHo, bend: M.rv || !(sb > 0) ? Infinity : mP.sy / sb,
    life: p.useBrg ? Math.pow(L10h / p.Lreq, 1 / pexp) : Infinity, stat: p.useBrg ? s0 / p.s0min : Infinity, motor: p.useMotor ? op.margin : Infinity };
  const speedOK = !p.useBrg || !(p.brgNlim > 0) || nRel <= p.brgNlim;
  const backlash = 2 * (p.dr / (M.e * M.Zd) + (M.rv ? 0 : p.tol / p.Ro)) * R2D * 60; // arcmin, rigid-body estimate
  return { ...R, Peq, Pmax, nOut, nRel, L10h, s0, Creq, C0req, speedOK, sHo, sb, QpkMax, sHall, SF, op,
    SFmin: Math.min(...Object.values(SF)), backlash, Tin: op.Tdes / (r.total * r.eta), sHmax, Fmax: mx(R.Fp), aMax: mx(R.aM) };
}
export { TAU, MAT, profile, build, frame, loads, sweep, prepare, holeWorld, profWorld, ratios };
