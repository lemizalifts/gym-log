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
  const box = h => h.ev('document.querySelector(`.card[data-i="${rows.indexOf(X)}"] [data-a=load]`).value');
  const reload = h => h.ev('(() => { const r = X.r; digest(); X = rows.find(y => y.r === r); render(); return 1; })()');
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
      check('the load box does not show the old pin number', (await box(h)) !== '7', await box(h));
      await logSet(h, await h.ev('rows.indexOf(X)'), 1, 10, 2, 20); await h.page.waitForTimeout(300);
      const two = await h.ev('D.log[X.r - 5].slice(29, 31).map(String)');
      check('set 2 at 20 kg does not turn set 1 into 20 kg or 7 kg', is(two, ['0', '20']), two);
      await swap(h, RDL); const s = await row(h);
      check('back on the machine: set 1 has its pin number and its machine again, and 20 kg is no pin number', s[1] === 'Stack' && s[2] === '7' && s[6] === '7', s);
      await swap(h, DB); const t = await h.ev('[String(X.load), ...D.log[X.r - 5].slice(29, 31).map(String)]');
      check('and the 20 kg set returns on the dumbbell exercise', is(t, ['20', '0', '20']), t);
      await h.browser.close();
    })(),
    (async () => {
      const h = await start('pin'), was = await row(h); await swap(h, DB); await reload(h); await swap(h, RDL); const s = await row(h);
      check('the number also returns when the rows were read again between the swaps', is(s, was), s);
      await h.ev(`saveMach('${DB}', {9: 'pin'}); 1`); await swap(h, DB); const o = await row(h);
      check('a pin number does not follow to another pin machine', o[2] === '' && o[6] === '', o);
      await swap(h, RDL); const e = await row(h); check('and it returns from there too', is(e, was), e);
      await h.browser.close();
    })(),
    (async () => {
      const h = await start('pin');   // the sheet answers slowly: the save must send the row as it is after the swap
      const s = await h.ev(`(async () => { const q = []; const m = mergeRemote, e = enqueue; mergeRemote = () => new Promise(r => setTimeout(() => r(false), 300)); enqueue = async d => { q.push(...d); return false; };
        const w = writeLog(X, 'sets'); await swapTo(X, '${DB}'); await w; mergeRemote = m; enqueue = e; return q.filter(d => d.range.startsWith('Log!H')).map(d => String(d.values[0][0])); })()`);
      check('a slow save does not write the pin number again after the swap', s.length === 2 && s.every(v => v === ''), s);
      await h.browser.close();
    })(),
    (async () => {   // the dropped weight is no "0 kg" for the coach
      const h = await start('pin'); await swap(h, DB); const at = await h.ev('rows.indexOf(X)');
      await h.ev(`ls.set('gl.quickv', { load: '20', reps: '10', rir: '0' }); { const f = planFor; planFor = () => ({ week: X.week, code: X.day }); quickLog(); planFor = f; } 1`); await h.page.waitForTimeout(300);
      const two = await h.ev('X.s.slice(0, 2).map(z => String(z.load))');
      check('quick log: set 2 does not give set 1 its weight', is(two, ['0', '20']), [at, two]);
      const b = await h.ev('(biasCache = null, rirBias().bias)');
      check('the RIR calibration ignores a set without a weight', b < 1, b); await h.browser.close();
    })(),
    (async () => {
      const h = await start('pin'); await swap(h, 'Assisted pull-up'); await logSet(h, await h.ev('rows.indexOf(X)'), 1, 8, 2, 30); await h.page.waitForTimeout(300);
      const two = await h.ev('D.log[X.r - 5].slice(29, 31).map(String)');
      check('assisted machine: no set is stored as 0 help', is(two, ['30', '30']), two); await h.browser.close();
    })(),
    (async () => {
      const h = await start('kg'); await h.ev(`saveMach('Leg press', {9: 'pin'}); 1`); await swap(h, 'Leg press'); const m = await row(h); await swap(h, DB); const s = await row(h);
      check('kg, then a pin machine, then kg: the pin machine shows no kg and the kg weight comes back', m[2] === '' && s[2] === '7' && s[6] === '7' && s[1] === '', [m, s]); await h.browser.close();
    })(),
    (async () => {
      const h = await start('pin'); await h.ev(`X.s[0] = { ...X.s[0], reps: '', rir: '', load: '' }; X.load = ''; cacheLog(X); 1`); await swap(h, DB);
      check('a typed pin number without a set leaves the load box too', (await box(h)) !== '7', await box(h)); await h.browser.close();
      const g = await start('pin'); await swap(g, DB); await g.ev('(() => { const b = document.querySelector(`.card[data-i="${rows.indexOf(X)}"] [data-a=reset]`); b.click(); b.click(); return 1; })()'); await g.page.waitForTimeout(300); await swap(g, RDL); const s = await row(g);
      check('after Reset, swapping back does not return the old number', s[2] === '' && s[4] === '', s); await g.browser.close();
    })(),
    (async () => {   // a set on each exercise: neither number is lost, and neither moves to the other exercise
      const h = await start('kg'); await h.ev(`saveMach('Leg press', {9: 'pin'}); 1`); const ad = () => h.ev('[X.plain, String(X.load), ...D.log[X.r - 5].slice(29, 31).map(String)]');
      await swap(h, 'Leg press'); await logSet(h, await h.ev('rows.indexOf(X)'), 1, 8, 2, 12); await h.page.waitForTimeout(300); const a = await ad();
      await swap(h, RDL); const b = await ad(); await swap(h, 'Leg press'); const c = await ad();
      check('kg set, pin set, back to kg: the kg weight returns and the pin set has no weight', is(a, ['Leg press', '12', '0', '12']) && is(b, [RDL, '7', '7', '0']), [a, b]);
      check('and the pin number returns on the pin machine', is(c, ['Leg press', '12', '0', '12']), c);
      await logSet(h, await h.ev('rows.indexOf(X)'), 0, 9, 2, 9); await h.page.waitForTimeout(300); await swap(h, RDL); const d = await ad();
      check('a set done again on the pin machine does not get the old kg weight', d[1] === '' && d[2] === '', d);
      check('swap chain: no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
    })(),
    (async () => {   // a weight typed in the load box with no set saved must not wipe the other exercise's logged load
      const typed = async (h, v) => { await h.ev(`(() => { const b = document.querySelector('.card[data-i="' + rows.indexOf(X) + '"] [data-a=load]'); b.value = '${v}'; b.dispatchEvent(new Event('input', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`); await h.page.waitForTimeout(200); };
      const h = await start('pin'), was = await row(h); await swap(h, DB); await typed(h, 20); const box20 = await h.ev('String(X.load)'); await swap(h, RDL); const a = await row(h);
      check('a kg weight typed with no set does not wipe the pin number', box20 === '20' && is(a, was), [box20, a]);
      await swap(h, 'Assisted pull-up'); await logSet(h, await h.ev('rows.indexOf(X)'), 1, 8, 2, 30); await h.page.waitForTimeout(300); await swap(h, RDL); const b = await row(h);
      check('a set on an assisted machine does not wipe it', b[2] === '7' && b[6] === '7', b); await h.browser.close();
      const g = await start('kg'); await g.ev(`saveMach('Leg press', {9: 'pin'}); 1`); await swap(g, 'Leg press'); await typed(g, 12); await swap(g, RDL); const c = await row(g);
      check('a pin number typed with no set does not wipe the kg weight', c[2] === '7' && c[6] === '7', c); await g.browser.close();
    })(),
    (async () => {   // review 22 Dec: the "0" of a set with no load here is no load for the box, and a set saved again belongs to the exercise it is saved on
      const h = await start('pin'); await swap(h, DB); await logSet(h, await h.ev('rows.indexOf(X)'), 1, 10, 2, 20); await h.page.waitForTimeout(300); await swap(h, RDL);
      check('back on the machine the load box shows the pin number, not 0', (await box(h)) === '7', await box(h)); await h.browser.close();
      for (const lv of ['', 0]) { const g = await start('pin'); await swap(g, DB); await logSet(g, await g.ev('rows.indexOf(X)'), 0, 12, 2, lv); await g.page.waitForTimeout(300); await swap(g, RDL); const s = await row(g);
        check(`a set saved again with ${lv === '' ? 'no load' : '0 kg'} on the other exercise does not get the pin number`, s[4] === '12' && s[3] !== '7' && s[6] !== '7', s); await g.browser.close(); }
      const a = await start('pin'); await swap(a, 'Assisted pull-up'); await logSet(a, await a.ev('rows.indexOf(X)'), 1, 8, 2, 30); await a.page.waitForTimeout(300); await reload(a);
      await a.ev(`(() => { const b = document.querySelector('.card[data-i="' + rows.indexOf(X) + '"] [data-a=load]'); b.value = '35'; b.dispatchEvent(new Event('input', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`); await a.page.waitForTimeout(200);
      await swap(a, RDL); const s = await row(a);
      check('assisted machine, rows read again, new box value: the pin number still returns', s[2] === '7' && s[6] === '7' && s[1] === 'Stack', s); await a.browser.close();
    })(),
    (async () => {   // kg, pin, lb, back to kg
      const h = await start('kg'); await h.ev(`saveMach('Leg press', {9: 'pin'}); saveMach('Hip thrust', {9: 'lb'}); 1`);
      await swap(h, 'Leg press'); await logSet(h, await h.ev('rows.indexOf(X)'), 1, 8, 2, 12); await h.page.waitForTimeout(300);
      await swap(h, 'Hip thrust'); await logSet(h, await h.ev('rows.indexOf(X)'), 2, 8, 2, 30); await h.page.waitForTimeout(300); await swap(h, RDL);
      const a = await h.ev('[String(X.load), ...D.log[X.r - 5].slice(29, 32).map(String)]');
      check('30 lb does not become 30 kg (it is 13.5 kg), and the first kg weight returns', is(a, ['7', '7', '0', '13.5']), a); await h.browser.close();
    })(),
    (async () => {   // a real 0 kg set
      const h = await start('kg'); await h.ev(`saveMach('Leg press', {9: 'pin'}); X.s[0].load = '0'; X.load = '0'; cacheLog(X); 1`); const was = await row(h);
      await swap(h, 'Leg press'); await swap(h, RDL); const a = await row(h);
      check('a set logged at 0 kg keeps its 0', was[6] === '0' && a[2] === '0' && a[6] === '0', [was, a]); await h.browser.close();
    })(),
    (async () => {
      const h = await start('lb'); await swap(h, DB); const s = await row(h);
      check('lb: the weight still becomes kg', s[2] === '45.5' && s[6] === '45.5', s); await h.browser.close();
    })(),
  ]);
})();
