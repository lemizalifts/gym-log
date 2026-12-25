// Kyle 22 Dec (Feedback row 8): "What stopped the set?" belongs to the set it was tapped on. A set that still reached its
// reps and load counts in full; the next set starts clear; an older whole-exercise flag reads as before.
const { open, check, logSet } = require('../lib.js'), F = require('../fakesheet.js');
const until = async (f, ms = 10000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 150)); } return false; };
const seed = () => { const D = JSON.parse(JSON.stringify(require('../seed.json')));
  const fill = (r, load, sets) => { const l = D.log[r - 5]; l[7] = load; sets.forEach(([reps, rir], k) => { l[8 + 2 * k] = reps; l[9 + 2 * k] = rir; }); };
  fill(30, '100', [['8', '2'], ['8', '2'], ['8', '2']]); fill(33, '40', [['10', '2'], ['10', '2'], ['10', '2'], ['10', '2']]);   // last week: Pendulum squat, Seated leg curl
  D.log[72 - 5][18] = 'G'; return D; };   // an older flag on Leg press: for the whole exercise
const start = async S => { const h = await open({ now: '2026-12-21T09:00:00', hash: '#train', token: true, google: S.handler, vp: [320, 640] }); await until(() => S.reads.some(r => r.includes('Log!A5:AV700'))); await h.page.waitForTimeout(800); return h; };
const idle = async h => { await until(async () => !(await h.ev('queue.length'))); await h.page.waitForTimeout(300); };
const tap = (h, i, sel) => h.page.evaluate(([i, sel]) => document.querySelector(`.card[data-i="${i}"] ${sel}`).click(), [i, sel]);
const grip = async (h, i) => { await tap(h, i, '[data-a=fF]'); await tap(h, i, '[data-a=fat][data-v=G]'); await idle(h); };
const look = (h, i) => h.page.evaluate(i => { const c = document.querySelector(`.card[data-i="${i}"]`); return { lbl: c.querySelector('.flaglbl').textContent, tired: c.querySelector('[data-a=fF]').classList.contains('on'), bal: c.querySelector('[data-a=fS]').classList.contains('on'), form: c.querySelector('[data-a=fT][data-v=FM]').classList.contains('on'), fix: [...c.querySelectorAll('.limfix')].map(e => e.textContent).join(' | ') }; }, i);
const SHEETRX = [/(^|[^A-Za-z@-])(G|LB|B|OM)([^A-Za-z]|$)/, /(^|[^A-Za-z@-])S([^A-Za-z]|$)/];   // the two tests in the sheet's hard-set formula (Log col W)
const sheetHalf = f => SHEETRX.reduce((n, rx) => n + rx.test(f), 0) * 0.5;
(async () => {
  const S = F.make(seed()), h = await start(S), row = n => h.ev(`rows.indexOf(dayRows(week, day).find(x => x.plain === ${JSON.stringify(n)}))`);
  check('the sheet formula still holds the two flag tests this file mirrors', await h.ev(`HARDW(9).includes('REGEXMATCH($S9,"(^|[^A-Za-z@-])(G|LB|B|OM)([^A-Za-z]|$)")') && HARDW(9).includes('REGEXMATCH($S9,"(^|[^A-Za-z@-])S([^A-Za-z]|$)")')`));
  // 1 Kyle's case: set 3 reached the same load and reps, then grip gave out
  const a = await row('Seated leg curl'), ar = await h.ev(`rows[${a}].r`), ct = await h.ev(`(c => [c.load, c.reps])(coach(rows[${a}]))`);
  check('the coach has a target from last week', ct[0] > 0 && ct[1] > 0, ct);
  for (const k of [0, 1, 2]) { await logSet(h, a, k, ct[1], 1, ct[0]); await h.page.waitForTimeout(1200); } await idle(h);
  await grip(h, a); let v = await look(h, a), f = S.get('Log', ar)[18];
  check('grip on a set that reached its reps and load: the sheet flag names set 3 and takes no half off', f === 'ok-G#3' && sheetHalf(f) === 0, f);
  check('the app counts 3 full sets', await h.ev(`hardLocal(rows[${a}])`) === 3, await h.ev(`hardLocal(rows[${a}])`));
  check('the card says set 3, keeps the grip reason and the strap tip, and says it counts in full', /set 3/.test(v.lbl) && v.tired && /straps/.test(v.fix) && /counts in full/.test(v.fix) && !/½ set\./.test(v.fix) && v.fix.length <= 60, v);
  await logSet(h, a, 3, ct[1], 1, ct[0]); await idle(h); v = await look(h, a); f = S.get('Log', ar)[18];
  check('set 4 starts clear: no chip lit, the label says set 4', /set 4/.test(v.lbl) && !v.tired, v);
  check('set 3 keeps its flag in the sheet and on the card', f === 'ok-G#3' && /set 3 grip \(full set\)/.test(v.fix), [f, v.fix]);
  // 2 a set that fell short counts as half
  const b = await row('Pendulum squat'), br = await h.ev(`rows[${b}].r`), bt = await h.ev(`(c => [c.load, c.reps])(coach(rows[${b}]))`);
  await logSet(h, b, 0, bt[1], 1, bt[0]); await h.page.waitForTimeout(1200); await logSet(h, b, 1, Math.max(1, bt[1] - 3), 1, bt[0]); await idle(h); await grip(h, b); v = await look(h, b); f = S.get('Log', br)[18];
  check('grip on a set short of its reps: half a set, in the sheet formula and in the app', f === 'G#2' && sheetHalf(f) === 0.5 && await h.ev(`hardLocal(rows[${b}])`) === 1.5, [f, await h.ev(`hardLocal(rows[${b}])`)]);
  check('the card says half a set for set 2', /set 2/.test(v.lbl) && /Set 2 counts as ½ set\./.test(v.fix) && /straps/.test(v.fix), v);
  // the set is saved again with the full reps (straps on): the flag turns to a full set with the same save
  await h.page.waitForTimeout(1200); await logSet(h, b, 1, bt[1], 1, bt[0]); await idle(h); await until(() => S.get('Log', br)[18] === 'ok-G#2'); f = S.get('Log', br)[18];   // on a slow machine the flag goes out a moment after the reps
  check('the same set saved again at its reps: the flag stays, the half comes back', f === 'ok-G#2' && await h.ev(`hardLocal(rows[${b}])`) === 2, f);
  // a lighter load is short too
  await h.page.waitForTimeout(1200); await logSet(h, b, 2, bt[1], 1, bt[0] - 20); await idle(h); await grip(h, b); f = S.get('Log', br)[18];
  check('the reps on a lighter load are not a full set', f === 'ok-G#2 G#3' && sheetHalf(f) === 0.5, f);
  // 3 the flag tapped before the first set is saved
  const c = await row('Standing calf raise'), cr = await h.ev(`rows[${c}].r`);
  await grip(h, c); check('tapped before set 1 is saved: it waits on set 1 as a half', S.get('Log', cr)[18] === 'G#1', S.get('Log', cr)[18]);
  await logSet(h, c, 0, 12, 1, 60); await idle(h); await until(() => S.get('Log', cr)[18] === 'ok-G#1'); check('set 1 then reaches its reps: full set, written with the set', S.get('Log', cr)[18] === 'ok-G#1', S.get('Log', cr)[18]);
  await tap(h, c, '[data-a=fS]'); await tap(h, c, '[data-a=fT][data-v=FM]'); await idle(h); v = await look(h, c); f = S.get('Log', cr)[18];
  check('balance and form go on the same set; form still reads as a form flag for the coach', f === 'ok-G#1 ok-S#1 FM#1' && v.bal && v.form && await h.ev(`techOf(rows[${c}].flag).join()`) === 'FM', [f, v]);
  await tap(h, c, '[data-a=fF]'); await tap(h, c, '[data-a=fat][data-v=G]'); await idle(h); check('a second tap takes the grip flag off that set only', S.get('Log', cr)[18] === 'ok-S#1 FM#1', S.get('Log', cr)[18]);
  // review 22 Dec: the flag tapped while the next set is typed, not saved, goes to that set
  const e = await row('Leg extension - back reclined'), er = await h.ev(`rows[${e}].r`);
  await logSet(h, e, 0, 12, 0, 50); await h.page.waitForTimeout(1200); await logSet(h, e, 1, 12, 0, 50); await idle(h);
  await h.page.evaluate(i => { const r = document.querySelector(`.card[data-i="${i}"] [data-k="2"] [data-a=reps]`); r.value = '6'; r.dispatchEvent(new Event('input', { bubbles: true })); }, e);
  await grip(h, e); v = await look(h, e); check('grip tapped with set 3 typed: the flag waits on set 3, not set 2', S.get('Log', er)[18] === 'G#3' && /set 3/.test(v.lbl) && v.tired, [S.get('Log', er)[18], v.lbl]);
  await logSet(h, e, 2, 6, 0, 50); await idle(h); check('set 3 saved short of its reps: half a set', S.get('Log', er)[18] === 'G#3' && await h.ev(`hardLocal(rows[${e}])`) === 2.5, S.get('Log', er)[18]);
  // a cleared set takes its flag with it; a note from another device stays
  S.set('Log', er, 19, 'note typed on the PC'); await h.page.waitForTimeout(1200);
  for (const n of [0, 1]) { await h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] [data-k="2"] [data-a=save]`).click(), e); await h.page.waitForTimeout(600); } await idle(h);
  check('set 3 cleared: its flag is gone, 2 full sets, the other device\'s note is still in the sheet', S.get('Log', er)[18] === '' && S.get('Log', er)[12] === '' && await h.ev(`hardLocal(rows[${e}])`) === 2 && S.get('Log', er)[19] === 'note typed on the PC', S.get('Log', er).slice(8, 20));
  // the same weight and reps as last week is a full set, when the coach asked for more
  check('the coach asks for more than last week on Seated leg curl', ct[0] > 40 || ct[1] > 10, ct);
  check('last week\'s load and reps again: full set', await h.ev(`(x => { const y = { ...x, s: x.s.map(z => ({ ...z })), flag: 'G#1' }; y.s[0] = { ...y.s[0], reps: '10', rir: '1', load: '40' }; const lo = { ...y, s: y.s.map(z => ({ ...z })) }; lo.s[0].reps = '9'; return [setHit(y, 1), setHit(lo, 1)].join(); })(rows[${a}])`) === 'true,false');
  // 4 an older whole-exercise flag
  const d = await row('Leg press (feet low)'), dr = await h.ev(`rows[${d}].r`); v = await look(h, d);
  check('an older flag with no set number: lit, half a set, as before', v.tired && /Counts as ½ set\./.test(v.fix), v);
  await tap(h, d, '[data-a=fS]'); await idle(h); check('another chip leaves the older flag alone: it still takes its half off', S.get('Log', dr)[18] === 'G S#1' && sheetHalf(S.get('Log', dr)[18]) === 1, S.get('Log', dr)[18]); await tap(h, d, '[data-a=fS]'); await idle(h);
  await logSet(h, d, 0, 12, 1, 120); await idle(h); check('saving a set leaves the older flag as it is, and it still takes the half off', S.get('Log', dr)[18] === 'G' && await h.ev(`hardLocal(rows[${d}])`) === 0.5, S.get('Log', dr)[18]);
  await h.page.waitForTimeout(1300); await tap(h, d, '[data-a=fF]'); await tap(h, d, '[data-a=fat][data-v=LB]'); await idle(h); const o1 = S.get('Log', dr)[18];
  await tap(h, d, '[data-a=fF]'); await tap(h, d, '[data-a=fat][data-v=LB]'); await idle(h);
  check('another tired chip on a set leaves the older flag alone too', /^G (ok-)?LB#1$/.test(o1) && sheetHalf(o1) === 0.5 && S.get('Log', dr)[18] === 'G', [o1, S.get('Log', dr)[18]]);
  // 5 reload and a second phone read the same
  await h.page.reload(); await h.page.waitForTimeout(2500); await h.ev('sdOpen.add(sessKey()); render()'); await h.page.waitForTimeout(300);
  check('after a reload: flags and counts are the same', await h.ev(`[rows[${a}].flag, rows[${b}].flag, hardLocal(rows[${a}]), hardLocal(rows[${b}])].join("|")`) === 'ok-G#3|ok-G#2 G#3|4|2.5', await h.ev(`[rows[${a}].flag, rows[${b}].flag, hardLocal(rows[${a}]), hardLocal(rows[${b}])].join("|")`));
  const p = await start(S); check('a second phone reads the same flags', await p.ev(`[rows[${a}].flag, rows[${b}].flag, rows[${c}].flag, rows[${d}].flag].join("|")`) === 'ok-G#3|ok-G#2 G#3|ok-S#1 FM#1|G', await p.ev(`[rows[${a}].flag, rows[${b}].flag, rows[${c}].flag, rows[${d}].flag].join("|")`));
  check('no page fits wider than the phone, no errors', await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !h.errs.length && !p.errs.length, [h.errs.slice(0, 2), p.errs.slice(0, 2)]);
  await p.browser.close(); await h.browser.close();
})().catch(e => { console.log('FAIL crash ' + String(e).slice(0, 300)); process.exit(1); });
