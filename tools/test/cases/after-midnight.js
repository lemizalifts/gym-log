/* A session started at 00:30 counted as yesterday's late session: after its first set, Train and Today moved to the day before.
   The night rule stays: a session of the day before keeps the app on that day until 04:00. */
const { open, check, logSet } = require('../lib.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
const state = h => h.ev('({ at: week + "|" + day, today: isoDay(today0()) })');
const first = async h => { await logSet(h, await h.ev('rows.indexOf(dayRows(week, day)[0])'), 0, 10, 2, 40); await wait(600); };
const saved = (h, k) => h.ev(`dayRows(...(([w, d]) => [+w, d])("${k}".split("|"))).some(loggedSets)`);
const night = async (now, name, go, want, extra = {}) => {
  const h = await open(Object.assign({ now, hash: '#train', token: true }, extra)); await wait(500);
  if (go) await h.ev(go); await wait(200); const k = (await state(h)).at; await first(h);
  await h.page.clock.runFor(125000); await wait(300); const open1 = await state(h);
  check(`${name}: two minutes after the first set, Train stays on the session`, open1.at === k, { k, open1 });
  check(`${name}: "today" is ${want}`, open1.today === want, open1);
  await h.page.reload(); await wait(700); const again = await state(h);
  check(`${name}: after a reload Train shows the session`, again.at === k && again.today === want, { k, again });
  check(`${name}: the set is still on the session`, await saved(h, k)); check(`${name}: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
};
(async () => {
  const prev = '((p) => { week = p.week; day = p.code; curEx = 0; render(); return 1; })(planFor(addD(today0(), -1)))';
  await Promise.all([
    night('2026-12-23T00:30:00', "Today's session started at 00:30", '', '2026-12-23'),
    night('2026-12-23T00:30:00', "Yesterday's session started late, at 00:30", prev, '2026-12-22'),
    night('2026-12-23T04:30:00', "Today's session at 04:30", '', '2026-12-23'),
  ]);
  // a day picked by hand after a reload in that night stays: the start-up day was the day before, so dayRoll moved the pick once
  const r = await open({ now: '2026-12-23T00:30:00', hash: '#train', token: true }); await wait(500); await first(r); await r.page.reload(); await wait(800);
  await r.ev(prev.replace('today0()', 'new Date()')); await r.page.clock.runFor(125000); await wait(300);
  check('after a reload, the session of the day before picked by hand stays on Train', (await state(r)).at === '2|D2', await state(r)); await r.browser.close();
  // the next session, begun at 23:40 the evening before, still counts for that evening
  const h = await open({ now: '2026-12-23T00:20:00', hash: '#train', token: true }); await wait(500);
  const own = (await state(h)).at, at = async s => { await h.ev(`(ls.set("gl.sess", ${s}), lateC = { at: 0, h: 0 }, 1)`); return (await state(h)).today; };
  check('a session begun at 23:40 keeps the day before', await at(`{ "${own}": { start: Date.now() - 40 * 60000, end: Date.now() - 60000 } }`) === '2026-12-22');
  check("yesterday's session at 21:00 to 22:30 keeps the day before", await at('{ "2|D2": { start: Date.now() - 200 * 60000, end: Date.now() - 110 * 60000 } }') === '2026-12-22');
  check("yesterday's session and then today's: the night rule still holds", await at(`{ "2|D2": { start: Date.now() - 200 * 60000, end: Date.now() - 110 * 60000 }, "${own}": { start: Date.now() - 600000, end: Date.now() - 60000 } }`) === '2026-12-22');
  await h.browser.close(); process.exit(process.exitCode || 0);
})().catch(e => { console.error(e); process.exit(1); });
