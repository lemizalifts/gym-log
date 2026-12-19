/* 1.219.0 (Kyle 19 Dec, FK3): a session with every planned set saved shows the recap only after Finish, so this test taps it (gl.fin). Deliberate spec change. */
/* GC1 (1.144.0): set review on the done screen. Plain labels against the plan, and a plan accuracy. */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
(async () => {
  // unit checks on setLabel: plan 8-12 reps at 1-2 in reserve (target 1.5)
  let h = await open({ now: '2026-12-14T20:00:00', hash: '#today' });
  const lab = (reps, rir, plan = '8-12', prir = '1-2', v) => h.ev(`setLabel({ reps: ${JSON.stringify(plan)}, rir: ${JSON.stringify(prir)} }, { reps: ${JSON.stringify(reps)}, rir: ${JSON.stringify(rir)}${v ? ', v: "str"' : ''} })`);
  check('10 reps at 2 in reserve = On plan', await lab('10', '2') === 'on');
  check('13 reps = Room to add (over the range)', await lab('13', '1') === 'room');
  check('10 reps at 4 in reserve = Room to add', await lab('10', '4') === 'room');
  check('"4+" in reserve = Room to add', await lab('9', '4+') === 'room');
  check('7 reps (1 under) = Close', await lab('7', '1') === 'close');
  check('10 reps at failure on a 2-3 plan = Close', await lab('10', '0', '8-12', '2-3') === 'close');
  check('6 reps (2 under) = Short', await lab('6', '0') === 'short');
  check('strength set: no label', await lab('2', '', '8-12', '1-2', true) === null);
  check('no rep plan: no label', await lab('10', '2', '', '1-2') === null);
  check('not logged: no label', await lab('', '', '8-12', '1-2') === null);
  await h.browser.close();

  // done screen: D1 with every set logged at 10 reps, 1 in reserve
  const mut = D => { D.log.filter(r => r[0] === '1' && r[1] === 'D1').forEach(r => fill(r, '50', Array.from({ length: +r[3] || 3 }, () => ['10', '1']))); };
  h = await open({ now: '2026-12-14T20:00:00', hash: '#train', mut });
  await h.ev('ls.set("gl.fin", { ...ls.get("gl.fin", {}), "1|D1": 1 }); week = 1; day = "D1"; render()'); await h.page.waitForTimeout(300);
  const t = await h.page.evaluate(() => document.querySelector('.setrev')?.innerText || '');
  check('done screen has the set review with an accuracy', /Set review/i.test(t) && /Plan accuracy \d+%/.test(t), t.slice(0, 120));
  check('set review starts folded', await h.page.evaluate(() => !document.querySelector('.setrev').open));
  const exp = await h.ev(`(() => { const rs = dayRows(1, "D1"), all = rs.flatMap(x => x.s.slice(0, x.sets).map(z => setLabel(x, z)).filter(Boolean)); return Math.round((all.filter(l => l === "on").length + all.filter(l => l === "close").length / 2) / all.length * 100); })()`);
  check('accuracy matches the labels', t.includes('Plan accuracy ' + exp + '%'), { exp, t: t.slice(0, 80) });
  check('no red or "mistake" words', !/mistake|fail|bad/i.test(t));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
