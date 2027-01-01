// QA round 2 (19 Dec): exercise names from an imported plan must count for their muscles in Progress and Train.
// writePlan used to leave the Library tab alone, and regionPlan / regionDone only count names found in the Library,
// so a friend's own names (Bench press, Barbell row, Back squat ...) counted for nothing.
const { open, check, until } = require('../lib.js'), { PROFILES, onboard, importPlan } = require('../friends.js');
(async () => {
  const p = PROFILES.find(p => p.name === 'friend-excel');
  let h = await open(Object.assign({}, p.opt)); await onboard(h); await importPlan(h, 2);
  const miss = await h.ev(`[...new Set(rows.filter(x => x.week === 1).map(x => x.plain))].filter(n => !(D.lib || []).some(v => v && v[0] === n))`);
  check('after an import every exercise name has a Library row', !miss.length, miss);
  const cr = n => h.ev(`(libList().find(e => e.name === ${JSON.stringify(n)}) || { cred: [] }).cred`);
  const bench = await cr('Bench press'), row = await cr('Barbell row'), squat = await cr('Back squat');
  check('Bench press counts for the chest', (bench[0] || 0) + (bench[1] || 0) > 0, bench);
  check('Barbell row counts for the back', (row[11] || 0) + (row[12] || 0) > 0, row);
  check('Back squat counts for the quads', (squat[2] || 0) > 0, squat);
  // the Log's hard-set column (W) is a sheet formula, so the test fills it for the logged week-1 rows
  await h.ev(`(D.log.forEach(r => { if (r && +r[0] === 1 && r[8]) { while (r.length < 23) r.push(""); r[22] = "3"; } }), digest())`);
  const t = JSON.parse(await h.ev(`JSON.stringify((() => { const pl = regionPlan(1), dn = regionDone(1); return { chest: pl["Chest - upper"] + pl["Chest - mid/lower"], back: pl["Lats"] + pl["Upper back"], done: Object.values(dn).reduce((a, b) => a + b, 0) }; })())`));
  check('the week-1 plan has chest and back sets', t.chest > 0 && t.back > 0, t);
  check('logged sets count as hard sets done', t.done > 0, t);
  await h.page.clock.setSystemTime(new Date('2026-12-20T10:00:00')); await h.page.evaluate(() => { location.hash = '#progress'; }); await until(h, 'document.querySelector(".stwin,.ovc")'); await h.page.waitForTimeout(400);
  const strip = await h.page.evaluate(() => (document.querySelector('.stwin,.ovc') || {}).innerText || '');
  check('Progress shows Chest and Back groups', /Chest/.test(strip) && /Back/.test(strip), strip.replace(/\s+/g, ' ').slice(0, 200));
  check('no page errors (friend)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // the sheet gets the rows too, and a plan whose names are all in the Library writes nothing to the Library tab
  h = await open({ now: '2026-12-14T09:00:00', token: true });
  const run = plan => h.ev(`(async () => { try { await writePlan(${plan}); } catch (e) { return String(e.msg || e.code || e); } return "ok"; })()`);
  const mk = n => `{ weeks: [1, 2, 3, 4].map(w => ({ deload: false, sessions: [{ name: "A", ex: ${n}.map(name => ({ name, sets: 3, reps: "8-12", rir: 2 })) }, { name: "B", ex: ${n}.map(name => ({ name, sets: 3, reps: "8-12", rir: 2 })) }] })) }`;
  const own = await h.ev(`JSON.stringify(libList().slice(0, 4).map(e => e.name))`);
  let n0 = h.writes.length; await run(mk(own));
  const w1 = h.writes.slice(n0).join(' ');
  check('owner: a plan of Library names leaves the Library tab unchanged', w1.length > 0 && !/Library!/.test(w1), w1.slice(0, 200));
  n0 = h.writes.length; await run(mk(`["Bench press", "Sam's own chest press thing"]`));
  const w2 = h.writes.slice(n0).join(' ');
  check('new names are written to the Library tab in the same write as the plan', /Library!A\d+/.test(w2) && /Program!A5/.test(w2), w2.slice(0, 300));
  const own2 = await cr('Sam\'s own chest press thing');
  check('a name the catalogue does not know gets the guessed group (Chest)', (own2[0] || 0) + (own2[1] || 0) > 0, own2);
  check('no page errors (owner)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
