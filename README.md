# do-it-gif.github.io

Work examples of Abu Saimoom, mechanical engineer. Live at https://do-it-gif.github.io/

Plain HTML, CSS and JavaScript. No build step, no backend, no trackers, no external requests.

| Path | What it is |
|---|---|
| `js/hero.js` | 3D view of the J1 cycloidal drive |
| `js/lab.js` | Live cross-section, using the solver from the Cycloidal Drive Designer |
| `js/arm.js` | Arm with gravity loads from the Robot Arm Sizing Workbench |
| `js/fea.js`, `js/bearings.js` | ANSYS results viewer, spindle speed check, bearing life |
| `js/planetary.js`, `js/cnc.js`, `js/rheo.js` | Planetary gear set, CNC gantry, sorting game |
| `data/parts.json` | Meshes tessellated from the STEP files in the `Robot-arm` repository |
| `tools/` | Cycloidal Drive Designer, runs in the browser |

Run locally: `python3 -m http.server`, then open http://localhost:8000

3D rendering uses three.js r170 (MIT). Fonts: Familjen Grotesk and Instrument Sans (SIL OFL 1.1).
