import { $, whileVisible, lerp, clamp, calm, TAU } from './util.js';
import { T, loadParts, makeRenderer, mat, steel, bearing, cyl } from './parts.js';

const DEG = Math.PI / 180, GROOVE = 1.2025 * DEG; // pin-groove phase measured on the housing CAD
export async function hero() {
  const cv = $('heroCanvas'), stage = $('heroStage'), tags = $('heroTags');
  const { r, scene } = makeRenderer(cv), cam = new T.PerspectiveCamera(26, 1, 10, 5000);
  const G = await loadParts();
  const root = new T.Group(), axis = new T.Group(); root.add(axis); scene.add(root);
  const dark = mat('#22302f', .55), light = mat('#e9eeec', .6), or = mat('#f2652a', .55), am = mat('#ffb23e', .55), st = steel();
  /* Each entry: a group that slides along the axis by `off` when exploded. */
  const slides = [], add = (off, ...objs) => { const g = new T.Group(); g.add(...objs); axis.add(g); slides.push({ g, off }); return g; };
  const mesh = (k, m) => new T.Mesh(G[k], m), at = (o, z, x = 0) => { o.position.z = z; o.position.x = x; return o; };
  const flip = (k, m, top) => { const o = mesh(k, m), g = new T.Group(); o.rotation.x = Math.PI; o.position.z = top; g.add(o); return g; };

  // fixed side
  const body = new T.Mesh(new T.RoundedBoxGeometry(42.3, 42.3, 40, 4, 3), mat('#2b3534', .4, .5)), cap = new T.Mesh(new T.RoundedBoxGeometry(42.3, 42.3, 9, 3, 2), mat('#b9c4c3', .35, .8));
  body.position.z = -21; cap.position.z = -5;
  const motor = add(-150, body, cap, at(cyl(2.5, 24, st), -1)), base = add(-100, mesh('j1_base', dark));
  add(-86, at(bearing(8, 22, 7), 5)); const low = add(-66, at(bearing(60, 78, 10), 5.6));
  const plate = add(122, flip('j1_backplate', dark, 51)); add(104, at(bearing(8, 22, 7), 39)); add(92, at(bearing(60, 78, 10), 35.4));
  const screws = []; for (let i = 0; i < 6; i++) { const s = new T.Group(); s.add(at(cyl(2.5, 47, st), 0), at(cyl(4.25, 5, st), 46)); s.position.set(25 * Math.cos((30 + 60 * i) * DEG), 25 * Math.sin((30 + 60 * i) * DEG), 0); screws.push(s); }
  const bolts = add(172, ...screws);
  // housing with its 20 steel pins turns as the output
  const house = new T.Group(), hm = flip('j1_housing', light, 45.5), pins = new T.InstancedMesh(new T.CylinderGeometry(2.5, 2.5, 20, 18), st, 20), M = new T.Matrix4(), R = new T.Matrix4().makeRotationX(Math.PI / 2);
  hm.rotation.z = GROOVE; for (let i = 0; i < 20; i++) pins.setMatrixAt(i, M.makeTranslation(37.5 * Math.cos(i * 18 * DEG), 37.5 * Math.sin(i * 18 * DEG), 25.5).multiply(R));
  house.add(hm, pins); const out = add(-24, house);
  // crank and the two discs, 180 degrees apart
  const shaft = new T.Group(); shaft.add(mesh('j1_shaft', mat('#cfe0df', .5)), at(bearing(12, 28, 8), 16.3, 1), at(bearing(12, 28, 8), 25.9, -1)); const sh = add(16, shaft);
  const d1 = new T.Group(), d2 = new T.Group(), m2 = mesh('j1_discs', am); m2.rotation.z = Math.PI; d1.add(at(mesh('j1_discs', or), 15.6)); d2.add(at(m2, 25.2)); const s1 = add(44, d1), s2 = add(66, d2);

  const names = [[motor, 'NEMA 17 motor', -26, 30], [base, 'Base', 3, 47], [low, '6812 bearing', 10, -43], [out, 'Housing, 20 steel pins', 25, 62], [s2, 'Printed discs', 30, -40], [plate, 'Back plate', 46, 47], [bolts, 'Six M5 screws', 51, -34]]
    .map(([o, t, z, h]) => { const e = document.createElement('span'); e.textContent = t; e.className = (h < 0 ? 'under' : '') + (/motor|Base|bearing|plate|screws/.test(t) ? ' extra' : ''); tags.append(e); return { o, e, z, h }; });

  let yaw = 0, pitch = 0, tx = 0, ty = 0, phi = 0, turns = 0, speed = calm ? 0 : 1, want = speed, ex = +$('explode').value / 100, W = 0, H = 0, wide = true, drag = null, dirty = true;
  const size = () => { W = stage.clientWidth; H = stage.clientHeight; wide = innerWidth > 1100; r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); dirty = true; };
  new ResizeObserver(size).observe(stage); size();
  $('explode').addEventListener('input', e => { want2 = +e.target.value / 100; }); let want2 = ex;
  const btn = $('spin'), label = () => { btn.textContent = want ? 'Stop the motor' : 'Start the motor'; btn.setAttribute('aria-pressed', String(!!want)); };
  btn.addEventListener('click', () => { want = want ? 0 : 1; label(); }); label();
  cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; tx += (e.clientX - drag[0]) * .008; ty = clamp(ty + (e.clientY - drag[1]) * .008, -1.3, 1.3); drag = [e.clientX, e.clientY]; });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null; });

  const v = new T.Vector3(), up = new T.Vector3(), z = new T.Vector3(0, 0, 1);
  function draw(dt) {
    speed += (want - speed) * Math.min(1, dt * 4); ex += (want2 - ex) * Math.min(1, dt * 9); yaw += (tx - yaw) * Math.min(1, dt * 12); pitch += (ty - pitch) * Math.min(1, dt * 12);
    const dphi = speed * dt * 3.4; phi += dphi; turns += dphi / TAU;
    // Discs are held by the output screws, so they only orbit. The housing moves one pin per motor turn.
    shaft.rotation.z = phi; const cx = Math.cos(phi), sy = Math.sin(phi); d1.position.set(cx, sy, 0); d2.position.set(-cx, -sy, 0); house.rotation.z = phi / 20;
    for (const s of slides) s.g.position.z = s.off * ex * .92 - 20;
    // Point the axis up to the right on wide screens and steeper on phones.
    const a = wide ? 24 : 58, dir = v.set(Math.cos(a * DEG), Math.sin(a * DEG), .62).normalize();
    root.quaternion.setFromUnitVectors(z, dir); const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), pitch)); root.quaternion.premultiply(q);
    const L = lerp(46, 182, ex), t = Math.tan(13 * DEG), wFrac = wide ? .62 : .98, hFrac = wide ? .9 : .9;
    const ax = Math.abs(Math.cos(a * DEG)) * .85, ay = Math.abs(Math.sin(a * DEG)) * .85, dist = Math.max((L * ax + 50) / (t * cam.aspect * wFrac), (L * ay + 58) / (t * hFrac)) + L * .3;
    cam.position.set(0, 0, dist); cam.lookAt(0, 0, 0);
    if (wide) cam.setViewOffset(W, H, -W * .2, 0, W, H); else cam.clearViewOffset();
    r.render(scene, cam);
    const show = clamp((ex - .42) * 5, 0, 1); tags.style.opacity = show;
    if (show > 0) names.forEach((n, i) => { n.o.getWorldPosition(up); axis.localToWorld(v.set(0, 0, n.o.position.z + n.z)); v.y += n.h * .98; v.project(cam); const w = n.e.offsetWidth, stem = 22; n.e.style.transform = `translate(${clamp((v.x + 1) / 2 * W - w / 2, 4, W - w - 4)}px,${(1 - v.y) / 2 * H + (n.h < 0 ? stem : -28 - stem)}px)`; });
    $('tin').textContent = turns.toFixed(0); $('tout').textContent = (turns / 20).toFixed(2);
  }
  whileVisible(stage, draw); draw(.016);
}
