import { $ } from './util.js';
/* Reliability from the Weibull life equation, Shigley eq. 11-9: x0 = 0.02, theta = 4.459, b = 1.483.
   Loads include the coupling load; af = 1.2 application factor. a = 3 for ball, 10/3 for roller. */
const B = [['Input A', 2000, 2013, 44, 10 / 3], ['Input B', 2000, 1672, 46.5, 10 / 3], ['Middle A', 375, 1504, 27, 3], ['Middle B', 375, 8132, 93.5, 10 / 3], ['Output A', 100, 7367, 65, 3], ['Output B', 100, 7178, 73.5, 10 / 3]];
export const rel = ([, n, F, C, a], h) => { const x = 60 * n * h / 1e6 * (1.2 * F / (C * 1e3)) ** a; return x <= .02 ? 1 : Math.exp(-(((x - .02) / 4.439) ** 1.483)); };
export function bearings() {
  const s = $('hrs'), box = $('relBars'), rows = [...B, ['All six']].map(b => { const d = document.createElement('div'), n = document.createElement('span'), v = document.createElement('b'), t = document.createElement('i'), u = document.createElement('u'); n.textContent = b[0]; t.append(u); d.append(n, v, t); box.append(d); return [d, v, u]; });
  const go = () => {
    const h = +s.value; let all = 1; $('hrsV').textContent = h.toLocaleString('en-US').replace(',', ' ') + ' h';
    const put = ([d, v, u], r) => { v.textContent = (r * 100).toFixed(r > .999 ? 2 : 1) + ' %'; u.style.transform = `scaleX(${Math.max(0, (r - .5) * 2)})`; d.className = r < .9 ? 'over' : ''; };
    B.forEach((b, i) => { const r = rel(b, h); all *= r; put(rows[i], r); }); put(rows[6], all);
    $('hrsSay').textContent = h <= 12000 ? 'Within the design life of 12 000 h.' : `${(h / 12000).toFixed(1)} times the design life. In about ${Math.max(1, Math.round((1 - all) * 100))} of 100 gearboxes, at least one bearing would have failed.`;
  };
  s.addEventListener('input', go); go();
}
