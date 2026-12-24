// A second device on the same sheet (Kyle 22 Dec: Home Screen app, then Safari): a session finished on the first one is finished on the second,
// a second "Finish" changes nothing in the sheet, and the guides already seen do not all show again.
const { open, check, logSet } = require('../lib.js'); const F = require('../fakesheet.js');
const seed = () => JSON.parse(JSON.stringify(require('../seed.json'))), wait = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await wait(150); } return false; };
const phone = async (S, hash, o) => { const n = S.reads.length, h = await open(Object.assign({ now: '2026-12-21T09:00:00', hash, token: true, google: S.handler }, o));
  await until(() => S.reads.slice(n).flat().some(r => /App settings'!A2/.test(r))); await wait(600); return h; };
const val = (S, k) => String((S.tabs['App settings'].rows.find(r => r && r[0] === k) || [])[1] || '').replace(/^'/, '');
const snap = S => JSON.stringify(['Daily', 'Log'].map(t => S.tabs[t].rows));
const quiet = async h => { await until(async () => !(await h.ev('queue.length'))); await wait(1500); };
const fin = async () => {
  const S = F.make(seed()), a = await phone(S, '#train'), i = await a.ev('+document.querySelector(".card[data-i]").dataset.i'), bo = () => S.tabs.Daily.rows.some(r => r && /\d:\d\d/.test(r[66] || ''));
  await logSet(a, i, 0, 8, 2, 60); await wait(1500); await a.ev('finishSess(); 1'); await until(bo); await quiet(a);
  const before = snap(S), b = await phone(S, '#today'); await until(() => b.ev('sessionDoneToday()'), 3000);
  check('a session finished on one device is finished on the second one', await b.ev('sessionDoneToday()') === true, await b.ev('sessionDoneToday()'));
  await b.ev('(() => { const p = dayPlan(); week = p.week; day = p.code; finishSess(); return 1; })()'); await quiet(b);
  check('"Finish" tapped again on the second device changes nothing in the Daily and Log tabs', snap(S) === before, { same: snap(S) === before });
  const c = await phone(S, '#train'); await wait(600); await c.page.evaluate(() => document.querySelector('[data-act=sdopen]')?.click()); await wait(500);   // a third device, where Finish was not tapped
  const j = await c.ev('+document.querySelector(".card[data-i]").dataset.i'); await logSet(c, j, 1, 7, 2, 60); await wait(1200);
  check('a set logged on another device carries the session on there', !(await c.ev('sessionDoneToday()')) && await c.ev(`loggedSets(rows[${j}])`) === 2, await c.ev(`loggedSets(rows[${j}])`));
  await a.browser.close(); await b.browser.close(); await c.browser.close(); };
const guides = async () => {
  const S = F.make(seed()), a = await phone(S, '#today', { ls: { 'gl.guides': { today: 1, train: 1 } }, settings: { guides: {} } });
  await until(() => /today/.test(val(S, 'guides')), 12000);
  check('the guides seen on the first device are in the sheet\'s App settings', /today/.test(val(S, 'guides')) && /train/.test(val(S, 'guides')), val(S, 'guides'));
  const b = await phone(S, '#today', { ls: { 'gl.guides': {} }, settings: { guides: {} } }); await wait(3500);
  check('the second device knows that the Today guide was seen', await b.ev('!!guideSeen().today'), await b.ev('JSON.stringify(guideSeen())'));
  await b.page.evaluate(() => { location.hash = '#me'; }); await wait(3500);
  check('no guide opens by itself on a second device (Kyle 24 Dec), also one not seen on any device', !(await b.page.evaluate(() => !!document.querySelector('#guide'))) && !(await b.ev('!!guideSeen().me')));
  await b.page.click('#top .gdbtn'); check('the ? button opens it there', await until(() => b.page.evaluate(() => !!document.querySelector('#guide')), 6000));
  await until(() => /"me"/.test(val(S, 'guides')), 12000);
  check('and it joins the list in the sheet, with the first device\'s guides kept', /"me"/.test(val(S, 'guides')) && /today/.test(val(S, 'guides')), val(S, 'guides'));
  await a.browser.close(); await b.browser.close(); };
const late = async () => {   // Finish tapped 45 minutes after the last set: the end time still goes to the sheet
  const S = F.make(seed()), a = await phone(S, '#train'), i = await a.ev('+document.querySelector(".card[data-i]").dataset.i'), bo = () => S.tabs.Daily.rows.some(r => r && /\d:\d\d/.test(r[66] || ''));
  await logSet(a, i, 0, 8, 2, 60); await quiet(a); await a.page.clock.fastForward('45:00'); await wait(500); await a.ev('finishSess(); 1'); await until(bo, 12000);
  const b = await phone(S, '#today', { now: '2026-12-21T10:00:00' }); await until(() => b.ev('sessionDoneToday()'), 3000);
  check('Finish tapped 45 minutes after the last set is still seen on the second device', bo() && await b.ev('sessionDoneToday()') === true, { bo: bo() });
  await a.browser.close(); await b.browser.close(); };
(async () => { await fin(); await late(); await guides(); })();
