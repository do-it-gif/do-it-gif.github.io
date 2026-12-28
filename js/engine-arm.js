// Vector maths, forward kinematics and gravity loads from my Robot Arm Sizing Workbench.
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  sc: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => Math.hypot(a[0], a[1], a[2]),
  unit: a => { const n = Math.hypot(a[0], a[1], a[2]); return n > 0 ? [a[0] / n, a[1] / n, a[2] / n] : [0, 0, 0]; },
  perp: (a, d) => { const t = a[0] * d[0] + a[1] * d[1] + a[2] * d[2]; return [a[0] - t * d[0], a[1] - t * d[1], a[2] - t * d[2]]; }
};
const M3 = {
  mul: (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j])),
  vec: (A, v) => [A[0][0] * v[0] + A[0][1] * v[1] + A[0][2] * v[2], A[1][0] * v[0] + A[1][1] * v[1] + A[1][2] * v[2], A[2][0] * v[0] + A[2][1] * v[1] + A[2][2] * v[2]],
  T: A => [[A[0][0], A[1][0], A[2][0]], [A[0][1], A[1][1], A[2][1]], [A[0][2], A[1][2], A[2][2]]],
  eye: () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  add: (A, B) => A.map((r, i) => r.map((x, j) => x + B[i][j])),
  zero: () => [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
};
function axang(a, th) { // Rodrigues
  const K = [[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]];
  const K2 = M3.mul(K, K), s = Math.sin(th), c = 1 - Math.cos(th);
  return [0, 1, 2].map(i => [0, 1, 2].map(j => (i === j ? 1 : 0) + s * K[i][j] + c * K2[i][j]));
}
function fk(q, P) {
  const n = P.n, p = [P.base.slice()], R = [], u = [], d = [];
  let Rp = M3.eye();
  for (let i = 0; i < n; i++) {
    u.push(M3.vec(Rp, P.a[i]));
    const Ri = M3.mul(Rp, axang(P.a[i], q[i]));
    R.push(Ri); d.push(M3.vec(Ri, P.e[i]));
    p.push(V.add(p[i], V.sc(d[i], P.L[i])));
    Rp = Ri;
  }
  return { p, R, u, d };
}
// gravity moment vector M_i = sum(r x W) about joint i, tau_i = u_i.M_i, resultant F_i, inertia J_i about axis i
function armLoads(q, P) {
  const n = P.n, K = fk(q, P), pts = P.pts;
  const pos = pts.map(s => V.add(K.p[s.own], M3.vec(K.R[s.own], s.loc)));
  const W = pts.map(s => [0, 0, -P.g * s.m]);
  const tau = [], J = [], M = [], F = [];
  for (let i = 0; i < n; i++) {
    let Mi = [0, 0, 0], Fi = [0, 0, 0], Ji = 0; const ui = K.u[i];
    for (let s = 0; s < pts.length; s++) {
      if (pts[s].own < i) continue;
      const r = V.sub(pos[s], K.p[i]);
      Mi = V.add(Mi, V.cross(r, W[s])); Fi = V.add(Fi, W[s]);
      const rp = V.perp(r, ui); Ji += pts[s].m * V.dot(rp, rp);
    }
    for (let k = i; k < n; k++) { const c = V.dot(K.d[k], ui); Ji += P.mL[k] * P.L[k] ** 2 / 12 * (1 - c * c); }
    tau.push(V.dot(ui, Mi)); J.push(Ji + P.Jtool); M.push(Mi); F.push(Fi);
  }
  return { tau, J, M, F, p: K.p, u: K.u, d: K.d, R: K.R, pos };
}
export { V, M3, fk, armLoads };
