// From the code review of the second-device fix: a session with EVERY planned set logged and Finish tapped on phone A; what does phone B show?
const T = '../'; const { open, check, logSet } = require(T + 'lib.js'); const F = require(T + 'fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require(T + 'seed.json'))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(150); } return false; };
const phone = async (S, hash, o) => { const n = S.reads.length, h = await open(Object.assign({ now: '2026-12-21T09:00:00', hash, token: true, google: S.handler }, o));
  await until(() => S.reads.slice(n).flat().some(r => /App settings'!A2/.test(r))); await wait(600); return h; };
const snap = S => JSON.stringify(['Daily', 'Log'].map(t => S.tabs[t].rows));
const quiet = async h => { await until(async () => !(await h.ev('queue.length'))); await wait(1500); };
const setW = (S, n) => S.writes.slice(n).flat().filter(w => w && /App settings/.test(w.range)).map(w => w.range);
(async () => {
  const S = F.make(seed()), a = await phone(S, '#train'), bo = () => S.tabs.Daily.rows.some(r => r && /\d:\d\d/.test(r[66] || ''));
  const plan = JSON.parse(await a.ev('JSON.stringify(dayRows(week, day).map(x => [rows.indexOf(x), x.sets]))'));
  console.log('plan rows', JSON.stringify(plan));
  // first set only, then a second phone opens mid-session
  await logSet(a, plan[0][0], 0, 8, 2, 60); await wait(1500); await quiet(a);
  const m = await phone(S, '#train');
  check('SAFETY: mid-session on A (no Finish, BO empty), phone B does not count it finished', !bo() && await m.ev('sessionDoneToday()') === false && await a.ev('sessionDoneToday()') === false, { bo: bo(), b: await m.ev('sessionDoneToday()'), a: await a.ev('sessionDoneToday()') });
  await m.browser.close();
  for (const [i, n] of plan) for (let k = 0; k < n; k++) { if (i === plan[0][0] && k === 0) continue; try { await logSet(a, i, k, 8, 2, 60); } catch (e) { console.log('logSet failed', i, k, String(e).slice(0, 120)); } await wait(700); }
  await wait(1500);
  console.log('A: dayDone', await a.ev('dayDone(week, day)'), 'fkOn', await a.ev('fkOn(week, day)'), 'slide bar', await a.page.evaluate(() => !!document.querySelector('#view .fkslide')));
  await a.ev('finishSess(); 1'); await until(bo); await quiet(a);
  console.log('A after Finish: fkOn', await a.ev('fkOn(week, day)'), 'recap', await a.page.evaluate(() => !!document.querySelector('#view .sdone')), 'BO in sheet', bo());
  const before = snap(S), nw = S.writes.length, b = await phone(S, '#train'); await until(() => b.ev('sessionDoneToday()'), 3000); await wait(1500);
  const st = { done: await b.ev('sessionDoneToday()'), dayDone: await b.ev('dayDone(week, day)'), finElse: await b.ev('finElse(week, day)'), fkOn: await b.ev('fkOn(week, day)'),
    slide: await b.page.evaluate(() => !!document.querySelector('#view .fkslide')), recap: await b.page.evaluate(() => !!document.querySelector('#view .sdone')),
    finishBtns: await b.page.evaluate(() => document.querySelectorAll('#view [data-act=finish]').length) };
  check('phone B counts the full session finished', st.done === true, st);
  check('phone B shows the recap and no "Slide to finish" / Finish button', st.recap && !st.slide && !st.finishBtns, st);
  await quiet(b);
  check('opening phone B wrote nothing to Daily and Log', snap(S) === before, { same: snap(S) === before });
  check('opening phone B sent no App settings write', setW(S, nw).length === 0, setW(S, nw));
  console.log('errs', JSON.stringify(a.errs.concat(b.errs).slice(0, 3)));
  await a.browser.close(); await b.browser.close();
})();
