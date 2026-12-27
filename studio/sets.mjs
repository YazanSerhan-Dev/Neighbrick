// The two places people can be, the cabinet with the rare things, and the camera that looks at each of them.
import * as home from './home.mjs'; import * as corner from './corner.mjs'; import * as cabinet from './cabinet.mjs';
export const SETS = {
  home: { scene: home, W: 1200, H: 648, exposure: 1.8, vignette: 0.25, cam: { pos: [0, 2.05, 13.4], look: [0, 1.42, 2.5], fov: 33.5, focus: 10.9, lens: 0.004 } },
  corner: { scene: corner, W: 520, H: 428, exposure: 1.8, vignette: 0.16, cam: { ...corner.camera, focus: 7.2, lens: 0.003 } },
  cabinet: { scene: cabinet, W: 900, H: 960, exposure: 1.5, vignette: 0, cam: { ...cabinet.camera, focus: 8.85, lens: 0.001 } },
};
/** Everyone's walls are painted like their building. The order is the one in public/building.js. */
export const WALLS = ['#c99a89', '#d9c096', '#96a6bf', '#9db09f', '#b592a7', '#ddd1ba', '#a09eae'];
