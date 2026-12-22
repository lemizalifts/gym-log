/* BS83 (1.144.0): shortcut and voice links. #start opens today's session; #log/<key>/80x10@2 logs the next set with those numbers.
   Since 22 Dec the link holds the account's key (settings.qkey); a link without it asks first (sec-hunt-22-dec.js). */
const { open, check } = require('../lib.js');
(async () => {
  let h = await open({ now: '2026-12-21T12:00:00', hash: '#today', settings: { qkey: 'k1k2k3k4k5' } });
  const p = (t) => h.ev(`JSON.stringify(parseQuick(${JSON.stringify(t)}))`).then(JSON.parse);
  check('80x10@2 reads weight, reps and reserve', JSON.stringify(await p('80x10@2')) === JSON.stringify({ load: '80', reps: '10', rir: '2' }));
  check('"82.5 x 8" works, reserve left empty', JSON.stringify(await p('82.5 x 8')) === JSON.stringify({ load: '82.5', reps: '8', rir: '' }));
  check('"60,12,1" works (voice answers joined by commas)', (await p('60,12,1'))?.rir === '1');
  check('nonsense is refused', await p('eighty') === null && await p('80x0') === null && await p('80x10@15') === null);
  await h.page.evaluate(() => { location.hash = '#start'; }); await h.page.waitForTimeout(400);
  const st = JSON.parse(await h.ev('JSON.stringify({ route, week, day, plan: planFor(today0()) })'));
  check('#start opens Train on today\'s session', st.route === 'train' && st.week === st.plan.week && st.day === st.plan.code, st);
  await h.page.evaluate(() => { location.hash = '#log/k1k2k3k4k5/' + encodeURIComponent('77.5x9@1'); }); await h.page.waitForTimeout(500);
  const z = JSON.parse(await h.ev('JSON.stringify((() => { const x = dayRows(week, day).find(y => loggedSets(y) > 0); return x && x.s.find(s => s.reps !== ""); })())'));
  check('#log/77.5x9@1 logs the next set with those numbers', z && z.load === '77.5' && z.reps === '9' && z.rir === '1', z);
  check('the link does not stay in the address bar', await h.page.evaluate(() => !location.hash.includes('77.5')));
  check('Me > Shortcuts lists the new links', await h.page.evaluate(() => { location.hash = '#me/quick'; return true; }) && (await (async () => { await h.page.waitForTimeout(400); return h.page.evaluate(() => /#start/.test(document.querySelector('#ms-quick')?.innerHTML || '') && /#log\/k1k2k3k4k5\/80x10@2/.test(document.querySelector('#ms-quick')?.innerHTML || '')); })()));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
