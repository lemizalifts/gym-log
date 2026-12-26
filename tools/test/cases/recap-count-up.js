// The first recap after an app start is drawn again when facts.js arrives. The numbers must still count up to the real ones
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-14T17:00:00', token: true, hash: '#train', route: page => page.route('**/facts.js*', async r => { await new Promise(s => setTimeout(s, 60)); await r.fallback(); }) });
  await h.page.waitForTimeout(300);
  const lazy = await h.ev(`(() => { dayRows(week, day).forEach(x => { x.load = "50"; x.s.forEach((z, k) => { if (k < x.sets) Object.assign(z, { reps: "8", rir: "1", load: "50" }); }); x.hard = String(x.sets); });
    const lazy = typeof factLines !== "function" && !reduceMotion; window.__want = dayRows(week, day).reduce((a, x) => a + x.sets, 0); nutshell(); return lazy; })()`);
  await h.page.waitForSelector('#nutshell .eqs'); await h.page.waitForTimeout(2000);
  const o = await h.page.evaluate(() => ({ want: window.__want, sets: document.querySelector('#nutshell .nutbig').textContent, hard: document.querySelector('#nutshell .kpi .v').textContent }));
  check('the facts arrived after the first draw, with motion on', lazy);
  check('the count ends on the real numbers', o.sets === `${o.want}/${o.want} sets` && o.hard === String(o.want), o);
  check('no errors', !h.errs.length, h.errs);
  await h.browser.close();
})();
