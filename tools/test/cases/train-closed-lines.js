/* Kyle 26 Dec: the second lift of a closed superset was drawn over "Add an exercise". A closed line is as high as its words. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#train', now: '2026-12-23T09:00:00', token: true, vp: [390, 844] }), P = h.page; await P.waitForTimeout(900);
  await h.ev(`(dayRows(week, day).slice(-2).forEach(x => { x.name = x.plain + ' (SS-Z)'; }), curEx = 0, render(), 1)`);
  for (const [w, ts] of [[320, 'xl'], [320, ''], [360, ''], [390, ''], [430, '']]) {
    await P.setViewportSize({ width: w, height: 844 }); await h.ev(`(settings.ts = "${ts}", applyTheme(), render(), 1)`); await P.waitForTimeout(500);
    const r = await P.evaluate(() => { const b = [...document.querySelectorAll('.tll')].filter(b => b.offsetHeight), H = e => e.getBoundingClientRect();
      return { pair: b.at(-1).children.length, spill: b.filter(b => H(b.lastElementChild).bottom > H(b).bottom + .5 || H(b.firstElementChild).top < H(b).top - .5).map(b => b.innerText), low: Math.min(...b.map(b => H(b).height)), gap: H(document.querySelector('.addcard h2')).top - H(b.at(-1).lastElementChild).bottom, one: H(b[0]).height }; });
    check(`${w} px${ts && ' text ' + ts}: every closed line holds its words, and the superset ends above Add an exercise`, r.pair === 2 && !r.spill.length && r.low >= 44 && r.gap >= 0, r);
  }
  if (process.env.SHOT) { await P.setViewportSize({ width: 390, height: 844 }); await P.waitForTimeout(400); await P.evaluate(() => scrollTo(0, 1e5)); await P.waitForTimeout(500); await P.screenshot({ path: process.env.SHOT }); }
  check('no page errors', !h.errs.length, h.errs); await h.browser.close();
})();
