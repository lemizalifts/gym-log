/* Kyle 21 Dec (Feedback row 6): the exercise research shows no [EXTRAPOLATION] or [MECHANISM] tags. A plain sentence says
   that no study tested the exercise itself, in words anyone can read. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#train', now: '2026-12-16T09:00:00' }); await h.page.waitForTimeout(500);
  const r = await h.ev(`(async () => { exev = await fetch("exev.json").then(r => r.json()); const pick = tag => Object.keys(exev.i).find(n => (exev.r[exev.i[n]][3] || "").includes(tag));
    const out = {}; for (const t of ["[EXTRAPOLATION]", "[MECHANISM]"]) { const n = pick(t); out[t] = n && evThis({ plain: n }).replace(/<[^>]+>/g, " "); } return out; })()`);
  for (const [t, txt] of Object.entries(r)) {
    check(`${t} text shows no tag in square brackets`, txt && !/\[[A-Z]{4,}\]/.test(txt), txt && txt.slice(0, 200));
    check(`${t} text says it in plain words`, txt && /No study (tested|measured)/.test(txt), txt && txt.slice(0, 200));
  }
  const all = await h.ev(`exev.r.map(r => evPlain(r[3])).filter(t => /\\[[A-Z]{4,}\\]/.test(t)).length`);
  check('no research text keeps a tag', all === 0, all);
  check('no errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
