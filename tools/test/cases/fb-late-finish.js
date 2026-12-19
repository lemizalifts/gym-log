/* Kyle 19 Dec 00:39 + 00:41 feedback: a session finished without the last exercise (Cable crunch skipped) had no tick on
   the day, and after midnight the app moved on to the next day's plan. Finished = all sets, Finish tapped, or a past day. */
const { open, check } = require('../lib.js');
(async () => {
  let h = await open({ now: '2027-01-08T21:00:00', hash: '#train' }); await h.page.waitForTimeout(500);
  const p = JSON.parse(await h.ev('JSON.stringify(planFor(today0()))')), key = p.week + '|' + p.code;
  // every exercise logged except the last one, then Finish
  await h.ev(`(() => { const rs = dayRows(${p.week}, "${p.code}"); rs.slice(0, -1).forEach(x => x.s.forEach(z => { z.reps = "10"; z.w = "50"; })); rs[rs.length - 1].s.forEach(z => z.reps = ""); const f = ls.get("gl.fin", {}); f["${key}"] = 1; ls.set("gl.fin", f); render(); return 1; })()`);
  await h.page.waitForTimeout(400);
  check('not every set is logged (the last exercise was skipped)', !(await h.ev(`dayDone(${p.week}, "${p.code}")`)));
  check('Finish counts: the session is finished', await h.ev(`sessFinished(${p.week}, "${p.code}")`));
  check('the day tab in Train has the tick', await h.ev(`!!document.querySelector('[data-tday="${p.code}"].done')`));
  check('Today counts the session as done', await h.ev(`dayParts(dailyIndexFor(today0())).find(q => q[0] === "Session")[1] === true`));
  await h.browser.close();
  // 00:39 the next night, last set 30 min ago: still the same training day
  h = await open({ now: '2027-01-09T00:39:00', hash: '#today' }); await h.page.waitForTimeout(500);
  await h.ev(`(ls.set("gl.sess", { "${key}": { start: Date.now() - 100 * 60000, end: Date.now() - 30 * 60000 } }), lateC = { at: 0, h: 0 }, 1)`);
  check('after midnight with a set saved in the last 4 h, today is still the session day', await h.ev('isoDay(today0())') === '2027-01-08' && JSON.parse(await h.ev('JSON.stringify(planFor(today0()))')).code === p.code);
  await h.ev(`(ls.set("gl.sess", { "${key}": { start: Date.now() - 9 * 3600000, end: Date.now() - 5 * 3600000 } }), lateC = { at: 0, h: 0 }, 1)`);
  check('no set in the last 4 h: the new day starts at midnight as before', await h.ev('isoDay(today0())') === '2027-01-09');
  await h.browser.close();
  h = await open({ now: '2027-01-09T05:00:00', hash: '#today' }); await h.page.waitForTimeout(400);
  await h.ev(`(ls.set("gl.sess", { "${key}": { start: Date.now() - 3 * 3600000, end: Date.now() - 60 * 60000 } }), lateC = { at: 0, h: 0 }, 1)`);
  check('from 04:00 the new day always starts', await h.ev('isoDay(today0())') === '2027-01-09');
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
