const T = '../';
const { open, check, logSet } = require(T + 'lib.js'); const F = require(T + 'fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require(T + 'seed.json'))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(150); } return false; };
const phone = async (S, hash, o) => { const n = S.reads.length, h = await open(Object.assign({ now: '2026-12-21T09:00:00', hash, token: true, google: S.handler }, o));
  await until(() => S.reads.slice(n).flat().some(r => /App settings'!A2/.test(r))); await wait(600); return h; };
const quiet = async h => { await until(async () => !(await h.ev('queue.length'))); await wait(1500); };
const bo = S => S.tabs.Daily.rows.filter(r => r && /\d:\d\d/.test(r[66] || '')).map(r => r[66]);
(async () => {
  // X: every planned set logged on A, then Finish; B opens Train
  { const S = F.make(seed()), a = await phone(S, '#train');
    const plan = await a.ev('JSON.stringify(dayRows(week, day).map(x => [rows.indexOf(x), x.sets, loggedSets(x)]))'); console.log('plan', plan);
    for (const [i, n, have] of JSON.parse(plan)) for (let k = have; k < n; k++) { try { await logSet(a, i, k, 8, 2, 60); } catch (e) { console.log('logSet failed', i, k, String(e).slice(0, 120)); } await wait(500); }
    console.log('A dayDone', await a.ev('!!dayDone(week, day)'), 'A fkOn', await a.ev('fkOn(week, day)'));
    await a.ev('finishSess(); 1'); await until(() => bo(S).length, 6000); await quiet(a); console.log('BO in sheet', bo(S));
    const b = await phone(S, '#train'); await wait(1200);
    const r = await b.ev('JSON.stringify({ dayDone: !!dayDone(week, day), fin: sessFinished(week, day), finElse: finElse(week, day), fkOn: fkOn(week, day), fkbar: !!document.querySelector(".fkbar"), finishBtns: document.querySelectorAll("[data-act=finish], .fkbar [data-act]").length, fkText: (document.querySelector(".fkbar")||{}).innerText || "", doneScreen: !!document.querySelector("[data-act=sdopen]") })');
    console.log('B', r); const o = JSON.parse(r);
    check('X: all sets + Finish on A: B shows the done screen, no finish bar', o.doneScreen && !o.fkbar, o);
    await a.browser.close(); await b.browser.close(); }
  // Y: one set + Finish on A; B edits that saved set
  { const S = F.make(seed()), a = await phone(S, '#train'), i = await a.ev('+document.querySelector(".card[data-i]").dataset.i');
    await logSet(a, i, 0, 8, 2, 60); await wait(1500); await a.ev('finishSess(); 1'); await until(() => bo(S).length, 6000); await quiet(a);
    const b = await phone(S, '#train'); await wait(800); console.log('Y B finished before edit', await b.ev('sessionDoneToday()'));
    await b.page.evaluate(() => document.querySelector('[data-act=sdopen]')?.click()); await wait(500);
    const j = await b.ev('+document.querySelector(".card[data-i]").dataset.i'); await logSet(b, j, 0, 9, 2, 60); await wait(1200);
    const r = await b.ev('JSON.stringify({ sets: loggedSets(rows[' + j + ']), fin: sessionDoneToday(), clock: !!moClk(), clockEl: !!document.querySelector("#top .mo-clk"), est: !!finishEst(week, day) })');
    check('Y: a rep fix (no new set) on B keeps the session finished there', JSON.parse(r).fin === true, JSON.parse(r));
    // Z: B has a gl.sess entry with this week|day key left from the block before
    const c = await phone(S, '#today', { ls: { 'gl.sess': { [await a.ev('sessKey()')]: { start: Date.parse('2026-09-01T10:00:00'), end: Date.parse('2026-09-01T11:00:00') } } } }); await wait(800);
    check('Z: an old gl.sess entry with the same week|day key does not hide the finish', await c.ev('sessionDoneToday()') === true, await c.ev('JSON.stringify(ls.get("gl.sess"))'));
    await a.browser.close(); await b.browser.close(); await c.browser.close(); }
})();
