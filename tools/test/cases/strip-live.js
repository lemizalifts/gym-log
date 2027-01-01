// Kyle 19 Dec: the live app.js has its comments removed (tools/strip.js in the deploy step). The stripped file must run
// the same: every page opens with no page error, and a set logs. Needs esbuild (CI installs it).
const { open, check, logSet, until } = require('../lib.js');
const ROUTES = ['#today', '#train', '#progress', '#progress/strength', '#plan', '#plan/program', '#me'];
(async () => {
  const src = require('fs').readFileSync(require('path').resolve(__dirname, '../../../app.js'), 'utf8'), out = require('../../strip.js').strip(src);
  // 22 Dec: the live file has no line breaks, so a count of comment lines cannot fail. Five comment texts from the source must be gone.
  const marks = ['BS73 practice session', 'SC16: browsers give a site', '================= TODAY', '================= boot', '================= PC layout'];
  check('the source holds the 5 comment texts this test looks for', marks.every(m => src.includes(m)));
  check('stripped app.js holds none of them', !marks.some(m => out.includes(m)));
  check('stripped app.js has no line breaks between statements (under 1,000 lines)', out.split('\n').length < 1000, out.split('\n').length);
  check('stripped app.js keeps "use strict" (the test hook needs it)', out.includes('"use strict";'));
  const h = await open({ strip: true, hash: '#today', now: '2026-12-14T09:00:00', token: true });
  for (const r of ROUTES) { await h.page.evaluate(r => { location.hash = r; }, r); await h.page.waitForTimeout(400);
    check(`stripped ${r} draws`, await until(h, `document.querySelector('#view').innerText.length > 30 && !document.querySelector('#view [data-act=redraw]')`)); }   // progress.js loads at the first visit: a slow machine still shows "Loading…" after 400 ms. The redraw button = the page did not load
  await h.page.evaluate(() => { location.hash = '#train'; }); await h.page.waitForTimeout(400);
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(250);
  const i = await h.ev('rows.indexOf(dayRows(week, day)[0])'); await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(500);
  check('stripped app: a set logs and is written', h.writes.some(w => /"100"/.test(w)), h.writes.length);
  check('stripped app: no page errors', h.errs.length === 0, h.errs.slice(0, 3));
  await h.browser.close();
})();
