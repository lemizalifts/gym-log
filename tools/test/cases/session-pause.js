/* BS82 (1.144.0): pause a session and finish it later the same day. Both parts count as one; the gap is not counted. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2026-12-21T12:00:00', hash: '#train' });
  const T0 = await h.ev('Date.now()');
  await h.ev('week = planFor(today0()).week; day = planFor(today0()).code; render()'); await h.page.waitForTimeout(200);
  // two sets at lunch, 2 minutes apart
  await h.ev('stampSession()'); await h.page.clock.fastForward('02:00'); await h.ev('stampSession()');
  await h.ev('openTools()'); await h.page.waitForTimeout(200);
  check('Session tools offers Pause', await h.page.evaluate(() => !!document.querySelector('#tools [data-act=pause]')));
  await h.page.evaluate(() => document.querySelector('#tools [data-act=pause]').click()); await h.page.waitForTimeout(200);
  check('Train shows the paused bar with Resume', await h.page.evaluate(() => /Session paused at/.test(document.querySelector('.pausebar')?.innerText || '') && !!document.querySelector('.pausebar [data-act=resume]')));
  // back 5 hours later: the next set resumes it
  await h.page.clock.fastForward('05:00:00'); await h.ev('stampSession()'); await h.page.clock.fastForward('02:00'); await h.ev('stampSession()');
  const m = JSON.parse(await h.ev('JSON.stringify(ls.get("gl.sess", {})[sessKey()])'));
  check('one session for the day (same key, first start kept)', Math.abs(m.start - T0) < 2000, m);
  check('the paused bar is gone after the next set', !m.pausedAt);
  const mins = await h.ev('sessMins(ls.get("gl.sess", {})[sessKey()])');
  check('minutes leave out the 5-hour gap (2 + 3 rest + 2 = 7)', mins === 7, mins);
  // a long gap with no Pause tap also counts as a pause
  await h.page.clock.fastForward('02:00:00'); await h.ev('stampSession()');
  check('a 2-hour gap with no tap is not counted (7 + 3 rest = 10)', await h.ev('sessMins(ls.get("gl.sess", {})[sessKey()])') === 10);
  // a normal 20-minute gap still counts
  await h.page.clock.fastForward('20:00'); await h.ev('stampSession()');
  check('a 20-minute gap counts as training time (30)', await h.ev('sessMins(ls.get("gl.sess", {})[sessKey()])') === 30);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
