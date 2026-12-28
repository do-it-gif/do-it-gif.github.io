import { $, whileVisible, clamp, press, calm } from './util.js';
import { fk, armLoads } from './engine-arm.js';
import { T, loadParts, makeRenderer, mat } from './parts.js';

const HZ = .165, A = .215, WR = .12, G = 9.81;
/* Model for the load engine: 3 kg arm spread so that full stretch with 1 kg gives the 13.5 Nm used in the J1 calculation. */
const model = m => ({ n: 6, g: G, base: [0, 0, 0], Jtool: 0, mL: [0, 0, 0, 0, 0, 0], L: [HZ, A, A / 2, A / 2, .06, .06],
  a: [[0, 0, 1], [0, 1, 0], [0, 1, 0], [1, 0, 0], [0, 1, 0], [1, 0, 0]], e: [[0, 0, 1], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0], [1, 0, 0]],
  pts: [{ own: 1, loc: [.1075, 0, 0], m: 1.13 }, { own: 2, loc: [.1075, 0, 0], m: 1.27 }, { own: 4, loc: [.06, 0, 0], m: .6 }, { own: 5, loc: [.06, 0, 0], m }] });
const J5_MAX = 1.56, J1_MAX = 79.8; // Nm: printed disc limit of J5; 6812 static limit with safety 2

export async function arm() {
  const cv = $('armCanvas'), stage = $('armStage'), { r, scene } = makeRenderer(cv), cam = new T.PerspectiveCamera(30, 1, .05, 20), geo = await loadParts();
  cam.up.set(0, 0, 1);
  const paper = mat('#ffffff', .9), ink = new T.LineBasicMaterial({ color: '#13211f' }), or = mat('#f2652a', .55), dark = mat('#22302f', .55), am = mat('#ffb23e', .6);
  const drawn = (g, m = paper) => { const o = new T.Group(); o.add(new T.Mesh(g, m), new T.LineSegments(new T.EdgesGeometry(g, 28), ink)); return o; };
  const part = (k, m, top) => { const o = new T.Mesh(geo[k], m); o.scale.setScalar(.001); if (top) { o.rotation.x = Math.PI; o.position.z = top / 1000; } return o; };
  const drum = (rad, h) => drawn(new T.CylinderGeometry(rad, rad, h, 36)); // axis y
  const box = (x, y, z) => drawn(new T.BoxGeometry(x, y, z));

  // floor grid and shadow
  const cg = document.createElement('canvas'); cg.width = cg.height = 1024; const k = cg.getContext('2d'); k.strokeStyle = '#a9c0c4'; k.lineWidth = 2; for (let i = 0; i <= 14; i++) { const q = i * 1024 / 14; k.beginPath(); k.moveTo(q, 0); k.lineTo(q, 1024); k.moveTo(0, q); k.lineTo(1024, q); k.stroke(); }
  k.globalCompositeOperation = 'destination-in'; const gr = k.createRadialGradient(512, 512, 60, 512, 512, 512); gr.addColorStop(0, '#000'); gr.addColorStop(1, 'transparent'); k.fillStyle = gr; k.fillRect(0, 0, 1024, 1024);
  const floor = new T.Mesh(new T.PlaneGeometry(1.4, 1.4), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cg), transparent: true, toneMapped: false })); scene.add(floor);
  const blob = new T.Mesh(new T.CircleGeometry(.035, 32), new T.MeshBasicMaterial({ color: '#13211f', transparent: true, opacity: .22 })); blob.position.z = .001; scene.add(blob);

  const plinth = box(.11, .11, .048); plinth.position.z = .024; const fixed = new T.Group(); fixed.position.z = .048; fixed.add(part('j1_base', dark)); scene.add(plinth, fixed);
  const J = [0, 1, 2, 3, 4, 5].map(() => new T.Group()); scene.add(J[0]);
  const top = new T.Group(); top.position.z = .048; top.add(part('j1_housing', or, 45.5), part('j1_backplate', dark, 51)); J[0].add(top);
  const post = box(.05, .062, .04); post.position.z = .117; J[0].add(post);
  J[1].position.z = HZ; J[0].add(J[1]); J[1].add(drum(.036, .072)); const up = box(A - .03, .034, .042); up.position.x = A / 2; J[1].add(up);
  J[2].position.x = A; J[1].add(J[2]); J[2].add(drum(.031, .066)); const f1 = box(A / 2 - .02, .034, .038); f1.position.x = A / 4 + .008; J[2].add(f1);
  J[3].position.x = A / 2; J[2].add(J[3]); const roll = drum(.028, .034); roll.rotation.z = Math.PI / 2; const f2 = box(A / 2 - .03, .026, .03); f2.position.x = A / 4; J[3].add(roll, f2);
  J[4].position.x = A / 2; J[3].add(J[4]); const w = new T.Group(); w.rotation.x = Math.PI / 2; w.position.y = .0155; w.add(part('j5_faceplate', dark), new T.Group()); const wh = part('j5_housing', or); wh.position.z = .004; w.add(wh); J[4].add(w);
  const neck = box(.05, .022, .022); neck.position.x = .05; J[4].add(neck); J[5].position.x = .06; J[4].add(J[5]); const grip = drum(.016, .02); grip.rotation.z = Math.PI / 2; grip.position.x = .022; J[5].add(grip);
  const load = new T.Mesh(new T.CylinderGeometry(.03, .03, .052, 40), am); load.rotation.x = Math.PI / 2; const loadG = new T.Group(); loadG.add(load); loadG.position.x = WR - .06; J[5].add(loadG);

  // state: cur follows goal
  let goal = { yaw: 0, r: .55, z: HZ, tilt: 0 }, q = [0, -.5, 1.1, 0, -.6, 0], wave = false, t = 0, az = -1.05, el = .34, drag = null, W = 1, H = 1, M = model(.9);
  const chips = [...document.querySelectorAll('[data-pose]')], POSES = { stretch: [.25, .55, HZ, 0], pick: [.95, .3, .035, Math.PI / 2], tuck: [.3, .19, .29, 0], wave: [.3, .16, .56, -Math.PI / 2] };
  const pose = n => { const p = POSES[n]; goal = { yaw: p[0], r: p[1], z: p[2], tilt: p[3] }; wave = n === 'wave'; press(chips, chips.find(b => b.dataset.pose === n) || null); };
  chips.forEach(b => b.addEventListener('click', () => pose(b.dataset.pose)));
  $('aM').addEventListener('input', () => { M = model(+$('aM').value); label(); }); const label = () => { $('aMV').textContent = (+$('aM').value).toFixed(2) + ' kg'; loadG.scale.setScalar(.45 + .55 * Math.cbrt(+$('aM').value)); }; label();
  function solve(g) {
    const rw = g.r - WR * Math.cos(g.tilt), zw = g.z + WR * Math.sin(g.tilt) - HZ, d = clamp(Math.hypot(rw, zw), .1, 2 * A - 1e-6), th = Math.atan2(zw, rw), ga = Math.acos(d / (2 * A));
    const q2 = -(th + ga), q3 = 2 * ga; return [g.yaw, q2, q3, 0, g.tilt - q2 - q3, 0];
  }
  const size = () => { W = stage.clientWidth; H = stage.clientHeight; r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); }; new ResizeObserver(size).observe(stage); size();
  const ray = new T.Raycaster(), P = new T.Vector2(), hit = new T.Vector3(), plane = new T.Plane(), lp = new T.Vector3(), scr = new T.Vector3();
  const setRay = e => { const b = cv.getBoundingClientRect(); P.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(P, cam); return b; };
  cv.addEventListener('pointerdown', e => {
    const b = setRay(e); load.getWorldPosition(lp); scr.copy(lp).project(cam); cv.setPointerCapture(e.pointerId);
    if (Math.hypot((scr.x - P.x) * b.width / 2, (scr.y - P.y) * b.height / 2) < 48) { plane.setFromNormalAndCoplanarPoint(cam.getWorldDirection(new T.Vector3()).negate(), lp); drag = { arm: true }; goal.tilt = 0; wave = false; press(chips, null); }
    else drag = { x: e.clientX, y: e.clientY };
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    if (drag.arm) { setRay(e); if (!ray.ray.intersectPlane(plane, hit)) return; const R = Math.hypot(hit.x, hit.y); if (R > .05) goal.yaw = Math.atan2(hit.y, hit.x); let rw = clamp(R, .17, .55) - WR, zw = clamp(hit.z, .035, .6) - HZ; const d = Math.hypot(rw, zw); if (d > 2 * A) { rw *= 2 * A / d; zw *= 2 * A / d; } goal.r = rw + WR; goal.z = zw + HZ; }
    else { az -= (e.clientX - drag.x) * .008; el = clamp(el + (e.clientY - drag.y) * .006, .02, 1.35); drag = { x: e.clientX, y: e.clientY }; }
  });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null; });
  // On touch screens the page still scrolls over the arm, unless the finger landed on the weight.
  cv.addEventListener('touchstart', e => { if (drag && drag.arm) e.preventDefault(); }, { passive: false });

  const rows = [['j5', 'J5 wrist torque', 'The printed discs allow 1.56 Nm'], ['j2', 'J2 shoulder, static holding torque', 'Not built yet. The motor is selected from this value.'], ['j1', 'Tilting moment on the J1 bearing', 'The 6812 allows about 80 Nm with a safety factor of 2']].map(([id, n, s]) => { const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('b'), i = document.createElement('i'), u = document.createElement('u'), m = document.createElement('small'); a.textContent = n; m.textContent = s; i.append(u); d.append(a, b, i, m); $('armBars').append(d); return { id, d, b, u }; });
  let said = '', tick = 0;
  function report() {
    const o = armLoads(q, M), m = +$('aM').value, jl = .6 * .0036 + m * .0144, j5 = Math.abs(o.tau[4]) + jl * 2.618 + .1; // plus starting torque and 0.1 Nm friction, as in j5/checks.m
    const v = { j5: [j5, J5_MAX], j2: [Math.abs(o.tau[1]), 18], j1: [Math.hypot(o.M[0][0], o.M[0][1]), J1_MAX] };
    for (const x of rows) { const [a, b] = v[x.id]; x.b.textContent = a.toFixed(x.id === 'j5' ? 2 : 1) + ' Nm'; x.u.style.transform = `scaleX(${clamp(a / b, 0, 1)})`; x.d.className = x.id === 'j5' && a > b ? 'over' : ''; }
    const R = Math.hypot(...fk(q, M).p[6].slice(0, 2)), tilt = goal.tilt;
    const s = wave ? 'Hei, and welcome.' : j5 > J5_MAX ? 'The wrist joint exceeds its limit, which is why it is currently rated for 0.9 kg.' : tilt > 1 ? 'The tool points straight down and the weight hangs below the wrist, so the load on J5 is small.' : R > .52 ? 'Full extension is the worst case for the shoulder and the base bearing. J1 turns around a vertical axis, so gravity does not load its motor.' : R < .25 ? 'In the folded position the load on the shoulder is small.' : 'The load on the shoulder grows as the weight is moved away from the base.';
    if (s !== said) $('armSay').textContent = said = s;
  }
  function draw(dt) {
    t += dt; const g = solve(goal); if (wave && !calm) { g[4] += Math.sin(t * 6) * .5; }
    let dy = g[0] - q[0]; dy -= Math.round(dy / (2 * Math.PI)) * 2 * Math.PI; const f = 1 - Math.exp(-dt * (drag && drag.arm ? 16 : 4.5)); q[0] += dy * f; for (let i = 1; i < 6; i++) q[i] += (g[i] - q[i]) * f;
    J[0].rotation.z = q[0]; J[1].rotation.y = q[1]; J[2].rotation.y = q[2]; J[3].rotation.x = q[3]; J[4].rotation.y = q[4]; J[5].rotation.x = q[5];
    const D = 1.62 * Math.max(1, 1.12 / cam.aspect), c = [.12, .03, .22]; cam.position.set(c[0] + D * Math.cos(el) * Math.cos(az), c[1] + D * Math.cos(el) * Math.sin(az), c[2] + D * Math.sin(el)); cam.lookAt(...c);
    load.getWorldPosition(lp); blob.position.x = lp.x; blob.position.y = lp.y; blob.scale.setScalar(1 + lp.z * 1.5); blob.material.opacity = .28 - lp.z * .3;
    r.render(scene, cam); if (++tick % 3 === 0) report();
  }
  pose('stretch'); draw(.5); report(); whileVisible(stage, draw);
}
