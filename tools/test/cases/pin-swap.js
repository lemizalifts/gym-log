// #450: a pin number logged on a machine turned into kg after a swap, so Progress showed a false load and a false drop.
const { open, check, logSet } = require('../lib.js');
const { PROFILES } = require('../friends.js');
(async () => {
  const p = PROFILES.find(x => x.name === 'friend-3wk');
  const start = async unit => {
    const h = await open({ ...p.opt, ls: { 'gl.onboarded': true }, hash: '#train' });
    await h.ev(`saveMach('Romanian deadlift' + VSEP + 'Stack', {9: '${unit}'}); window.X = dayRows(week, day)[0]; setVariant(X, 'Stack'); render(); 1`);
    await logSet(h, await h.ev('rows.indexOf(X)'), 0, 8, 2, unit === 'lb' ? 100 : 7); await h.page.waitForTimeout(300); return h;
  };
  // [exercise, machine, load, set 1 load, set 1 reps, cached H, cached AD, cached AT]
  const row = h => h.ev('(() => { const v = D.log[X.r - 5]; return [X.plain, X.vr, String(X.load), String(X.s[0].load || ""), String(X.s[0].reps), String(v[7]), String(v[29]), v[45] || ""]; })()');
  const swap = async (h, n) => { await h.ev(`swapTo(X, ${JSON.stringify(n)}).then(() => 1)`); await h.page.waitForTimeout(300); };
  const is = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const DB = 'DB Romanian deadlift', RDL = 'Romanian deadlift';
  await Promise.all([
    ...['pin', 'num'].map(async unit => {
      const h = await start(unit), was = await row(h);
      check(`${unit}: the set is logged on the machine`, was[0] === RDL && was[1] === 'Stack' && was[5] === '7' && was[4] === '8', was);
      await swap(h, DB); const s = await row(h);
      check(`${unit}: after a swap the number is not a kg load, and the reps stay`, is(s, [DB, '', '', '', '8', '', '', '']), s);
      await swap(h, RDL); const b = await row(h);
      check(`${unit}: swapping back returns the number and the machine`, is(b, was), [was, b]);
      check(`${unit}: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
    }),
    (async () => {
      const h = await start('pin'); await swap(h, DB);
      await h.ev('X.load = X.s[0].load = "20"; cacheLog(X); 1'); await swap(h, RDL); const s = await row(h);
      check('a kg weight typed after the swap is kept, and the old pin number does not replace it', s[1] === '' && s[2] === '20' && s[6] === '20', s);
      await h.browser.close();
    })(),
    (async () => {
      const h = await start('lb'); await swap(h, DB); const s = await row(h);
      check('lb: the weight still becomes kg', s[2] === '45.5' && s[6] === '45.5', s); await h.browser.close();
    })(),
  ]);
})();
