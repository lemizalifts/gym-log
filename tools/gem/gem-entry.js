// Source of gem.js (the competition level gems). Build: tools/gem/build.sh. Draws with pixelfx (MIT, see gem.js header).
import { createFrame, clearFrame, composite, painterFor, hex, mix, rgb } from "PFX/core/index.js";
import { Layer, brilliant, drawGem, glint } from "PFX/fx/pickups/_lib.js";
const BLACK = rgb(13, 13, 15), WHITE = rgb(255, 255, 255), L = new Layer(48, 48), cut = {}, fr = {};
const hsl = h => { const a = 0.85 * 0.4, f = n => { const k = (n + h * 12) % 12; return 0.6 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return rgb(f(0) * 255, f(8) * 255, f(4) * 255); };
// level k (0-9) as a cut stone in colour col ("#rrggbb", or "prism" for the moving rainbow); more facets each level
function draw(cv, k, col, t) {
  const w = cv.width, h = cv.height, f = fr[w + "x" + h] || (fr[w + "x" + h] = { f: createFrame(w, h), img: new ImageData(w, h) });
  const c = col === "prism" ? hsl((t * 0.15) % 1) : hex(col);
  const C = [mix(BLACK, c, 0.2), mix(BLACK, c, 0.4), mix(BLACK, c, 0.62), mix(BLACK, c, 0.82), c, mix(c, WHITE, 0.3), mix(c, WHITE, 0.62), WHITE];
  const g = cut[k] || (cut[k] = brilliant({ r: 9 + k * 0.35, n: 5 + k, pavilion: 7 + k * 0.3 }));
  clearFrame(f.f); const p = painterFor(f.f).place(0, 0);
  drawGem(L, p, g, w / 2, h / 2 - 1, t * 0.9, C, { gain: 1.05 });
  if (k >= 8) glint(p, w / 2 + Math.sin(t * 2) * 6, h / 2 - 7, 2, WHITE, 0.3);
  composite(f.f, f.img.data, null); cv.getContext("2d").putImageData(f.img, 0, 0);
}
window.GNGEM = { draw };
