// Strength score: at the same body weight, no women's standard is above the men's (finding 74).
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ fast: true, now: '2026-12-29T09:00:00', hash: '#train', token: true });
  const bad = await h.ev(`[...new Set(GSTD.filter(x => x.M).map(x => x.k))].flatMap(k => { const s = GSTD.find(x => x.k === k), t = k === "calf" || k === "seated_calf" ? stdCalf(k) : s; return t.F.flatMap((r, i) => r.map((v, j) => v > t.M[i][j] ? k + " " + GSTD_BW[i] + " kg tier " + j + ": " + v + " > " + t.M[i][j] : "")).filter(Boolean); })`);
  check('no women\'s value above the men\'s value', !bad.length, [bad.length, ...bad.slice(0, 4)]);
  const v = await h.ev('["leg_press", "leg_ext", "leg_curl"].map(k => { const s = GSTD.find(x => x.k === k); return [s.F[0][0], s.M[0][0], s.F[10][2]]; })');
  check('CONTROL a woman of 100 kg keeps the leg table', v.map(x => x[2]).join() === "181,106.5,63.5", v);
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
