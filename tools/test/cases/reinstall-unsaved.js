/* U18 Unsaved session: the person deletes the app and installs it again "to refresh" in the middle of a session.
   Sets that reached the sheet, the session's place and the settings must come back. A set still waiting on the phone is
   gone with the phone's storage (no app can keep it), so before that the banner must say it is not in the sheet yet.
   Then two windows of the app: one window's send is slow while the other window's send fails. Nothing is lost. */
const { open, check, logSet } = require('../lib.js'); const F = require('../fakesheet.js');
const NOW = '2026-12-21T18:00:00', S = F.make(JSON.parse(JSON.stringify(require('../seed.json'))));
const until = async (f, ms = 9000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 200)); } return false; };
(async () => {
  let h = await open({ now: NOW, hash: '#train', token: true, google: S.handler }); await until(() => S.reads.some(r => r.includes('Log!A5:AV700'))); await h.page.waitForTimeout(1000);
  const x = await h.ev('(() => { const i = +document.querySelector(".card[data-i]").dataset.i; return { i, r: rows[i].r }; })()');
  await h.ev('settings.name = "Robin"; saveSettings()'); await h.page.waitForTimeout(2200);
  await logSet(h, x.i, 0, 8, 2, 50); await until(() => S.get('Log', x.r)[8] === '8');
  S.mode = 'offline'; await logSet(h, x.i, 1, 7, 2, 50); await h.page.waitForTimeout(700);
  check('a set waiting offline: the banner says it is not in the sheet yet', /waiting for a signal/.test(await h.page.textContent('#banner')), (await h.page.textContent('#banner')).slice(0, 120));
  await h.browser.close(); S.mode = 'ok';   // deleted: the phone's storage is gone
  h = await open({ now: NOW, hash: '#train', token: true, google: S.handler, settings: { name: '' }, ls: { 'gl.cache': null } });
  await until(() => h.ev('!!D && settings.name === "Robin"')); await h.page.waitForTimeout(1200);
  const r = JSON.parse(await h.ev(`JSON.stringify({ s1: D.log[${x.r} - 5][8], s2: D.log[${x.r} - 5][10] || "", name: settings.name, week, day, q: queue.length })`));
  check('after the reinstall: the saved set and the settings are back, nothing is made up', r.s1 === '8' && r.s2 === '' && r.name === 'Robin' && r.q === 0, r);
  await logSet(h, x.i, 1, 7, 2, 50); await until(() => S.get('Log', x.r)[10] === '7');
  check('the session goes on: the lost set can be logged again next to the first', S.get('Log', x.r)[8] === '8' && S.get('Log', x.r)[10] === '7', S.get('Log', x.r).slice(7, 13));
  check('no page error', !h.errs.length, h.errs.slice(0, 2));
  // two windows: window A's send hangs, window B logs a set on the next lift and its send fails
  const p2 = await h.page.context().newPage(); await p2.goto('http://gn.test/#train'); await p2.waitForTimeout(2500); const ev2 = q => p2.evaluate(c => window.__ev(c), q);
  const y = await ev2('(() => { const i = +[...document.querySelectorAll(".card[data-i]")][1].dataset.i; return { i, r: rows[i].r }; })()');
  let free; const gate = new Promise(r => { free = r; });
  await h.page.route(/values:batchUpdate/, async route => { await gate; return route.fallback(); });
  await p2.route(/values:batchUpdate/, route => route.abort());
  await logSet(h, x.i, 2, 6, 2, 50); await h.page.waitForTimeout(700);
  await logSet({ page: p2 }, y.i, 0, 5, 2, 40); await p2.waitForTimeout(1200);
  const waiting = JSON.stringify(await ev2('ls.get("gl.queue", [])'));
  check('two windows: both sets wait in the phone storage while one send hangs and the other fails', new RegExp('M' + x.r).test(waiting) && new RegExp('!H' + y.r).test(waiting), waiting.slice(0, 300));
  free(); await h.page.waitForTimeout(1500);
  await p2.unroute(/values:batchUpdate/); await ev2('flush()'); await until(async () => !(await ev2('queue.length')));
  const row = S.get('Log', x.r);
  check('two windows: after the slow send ends and the signal is back, both sets are in the sheet', row[12] === '6' && row[8] === '8' && S.get('Log', y.r)[8] === '5', [row.slice(7, 17), S.get('Log', y.r).slice(7, 10)]);
  check('two windows: nothing waits in either window', (await ev2('queue.length')) === 0 && await until(async () => !(await h.ev('queue.length')), 4000)); await h.browser.close();
})();
