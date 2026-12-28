/* Loads the printed parts of my J1 and J5 joints. The mesh file is tessellated from the STEP files in github.com/do-it-gif/Robot-arm. */
import * as T from './vendor/three.js';
let once;
export function loadParts() {
  return once ||= fetch('data/parts.json').then(r => r.json()).then(({ index: ix, data }) => {
    const buf = Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer;
    const out = {};
    for (const [k, e] of Object.entries(ix)) {
      const g = new T.BufferGeometry(), raw = new Int16Array(buf, e.p[0], e.p[1]), pos = new Float32Array(raw.length);
      for (let i = 0; i < raw.length; i++) pos[i] = raw[i] / 400; // stored in 1/400 mm
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.BufferAttribute(new Int8Array(buf, e.n[0], e.n[1]), 4, true));
      g.setIndex(new T.BufferAttribute(e.w ? new Uint32Array(buf, e.i[0], e.i[1]) : new Uint16Array(buf, e.i[0], e.i[1]), 1));
      out[k] = g;
    }
    return out;
  });
}
export function makeRenderer(canvas) {
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
  const scene = new T.Scene(), pm = new T.PMREMGenerator(r); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55; pm.dispose();
  const sun = new T.DirectionalLight('#fff', 2.1); sun.position.set(-2, 3, 4); scene.add(sun, new T.HemisphereLight('#fff', '#88a', 0.5));
  return { r, scene };
}
export const mat = (color, rough = 0.62, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
export const steel = () => mat('#cfd8d8', 0.24, 0.95);
/* Simple ball bearing: two rings, a seal and balls. Axis z, bottom at z = 0. */
export function bearing(d, D, B) {
  const g = new T.Group(), ring = (a, b) => { const p = [[a, 0.4], [a + .4, 0], [b - .4, 0], [b, .4], [b, B - .4], [b - .4, B], [a + .4, B], [a, B - .4], [a, .4]].map(q => new T.Vector2(...q)); const m = new T.Mesh(new T.LatheGeometry(p, 72), steel()); m.rotation.x = Math.PI / 2; return m; };
  const w = (D - d) / 2, r = (D + d) / 4, n = Math.floor(Math.PI * 2 * r / (w * .82));
  g.add(ring(d / 2, d / 2 + w * .3), ring(D / 2 - w * .3, D / 2));
  const balls = new T.InstancedMesh(new T.SphereGeometry(w * .3, 14, 10), steel(), n), M = new T.Matrix4();
  for (let i = 0; i < n; i++) balls.setMatrixAt(i, M.makeTranslation(r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI), B / 2));
  g.add(balls); return g;
}
export function cyl(r, h, m, seg = 28) { const c = new T.Mesh(new T.CylinderGeometry(r, r, h, seg), m); c.rotation.x = Math.PI / 2; c.position.z = h / 2; const g = new T.Group(); g.add(c); return g; }
export { T };
