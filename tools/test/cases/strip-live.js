// Kyle 19 Dec: the live app.js has its comments removed (tools/strip.js in the deploy step). The stripped file must run
// the same: every page opens with no page error, and a set logs. Needs esbuild (CI installs it).
const { open, check, logSet } = require('../lib.js');
const ROUTES = ['#today', '#train', '#progress', '#progress/strength', '#plan', '#plan/program', '#me'];
(async () => {
  const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../../app.js'), 'utf8'), out = require('../../strip.js').strip(src);
  // esbuild keeps a few comments that sit inside array literals; the rest go
  const left = out.split('\n').filter(l => /^\s*(\/\/|\/\*)/.test(l)).length;
  check('stripped app.js keeps fewer than 20 comment lines (source has hundreds)', left < 20, left);
  check('stripped app.js keeps "use strict" (the test hook needs it)', out.includes('"use strict";'));
  const h = await open({ strip: true, hash: '#today', now: '2026-12-14T09:00:00', token: true });
  for (const r of ROUTES) { await h.page.evaluate(r => { location.hash = r; }, r); await h.page.waitForTimeout(400);
    check(`stripped ${r} draws`, (await h.page.evaluate(() => document.querySelector('#view').innerText.length)) > 30); }
  await h.page.evaluate(() => { location.hash = '#train'; }); await h.page.waitForTimeout(400);
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(250);
  const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'); await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(500);
  check('stripped app: a set logs and is written', h.writes.some(w => /"100"/.test(w)), h.writes.length);
  check('stripped app: no page errors', h.errs.length === 0, h.errs.slice(0, 3));
  await h.browser.close();
})();
