export const $ = id => document.getElementById(id);
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const C = { teal: '#0a6c72', deep: '#07474c', ink: '#13211f', orange: '#f2652a', amber: '#ffb23e', grid: '#e4eef2', steel: '#8fa3a3', white: '#ffffff' };

/* Calls tick(dt) only while the element is on screen and the tab is visible. */
export function whileVisible(el, tick) {
  let on = false, id = 0, last = 0;
  const run = t => { if (!on) return; const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; tick(dt); id = requestAnimationFrame(run); };
  const set = v => { if (v === on) return; on = v; cancelAnimationFrame(id); if (on) { last = performance.now(); id = requestAnimationFrame(run); } };
  let seen = false;
  new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; set(seen && !document.hidden); }, { rootMargin: '80px' }).observe(el);
  document.addEventListener('visibilitychange', () => set(seen && !document.hidden));
}
/* Canvas sized to its box at device resolution; returns context and size in CSS px. */
export function fit(cv) {
  const d = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); return [c, w, h];
}
/* Dragging around the middle of a canvas gives the change in angle (radians, counter-clockwise positive). */
export function crank(cv, onTurn, onHold) {
  let a = null;
  const ang = e => { const r = cv.getBoundingClientRect(); return -Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  cv.addEventListener('pointerdown', e => { a = ang(e); cv.setPointerCapture(e.pointerId); onHold(true); });
  cv.addEventListener('pointermove', e => { if (a === null) return; const b = ang(e); let d = b - a; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; a = b; onTurn(d); });
  const up = () => { if (a !== null) { a = null; onHold(false); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
export function press(buttons, active) { buttons.forEach(b => b.setAttribute('aria-pressed', String(b === active))); }
