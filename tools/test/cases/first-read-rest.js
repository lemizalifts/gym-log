/* #537, the rest: the phone has no sheet copy and the first read failed. Three cases still kept the pages empty: coach view
   while the coach's own changes wait, Google busy (503) at the second try, and an open feedback box with the cursor in it. */
const { open, check, until } = require('../lib.js');
const page = h => h.page.evaluate(() => document.querySelector('#view').innerText.trim());
const run = async (name, opt, back) => {
  const N = { bad: 0 }; let h1;
  const h = await open(Object.assign({ now: '2026-12-14T09:00:00', token: true, sheet: true, hash: '#today', mode: 'offline', route: (p, ctx) => ctx.route(/sheets\.googleapis/, r => N.bad > 0 && h1 ? (N.bad--, r.fulfill({ status: 503, contentType: 'application/json', body: '{}' })) : r.fallback()) }, opt, { ls: Object.assign({ 'gl.cache': null }, opt.ls) })); h1 = h;
  await until(h, `!D && /No signal, and nothing/.test(document.querySelector('#view').innerText)`);
  check(`${name}: no sheet copy and no signal`, /No signal/.test(await page(h)));
  await back(h, N); await until(h, `D && !/No signal/.test(document.querySelector('#view').innerText)`, 25000);
  const t = await page(h); check(`${name}: the page shows by itself`, t.length > 60 && !/No signal/.test(t), t.slice(0, 60));
  return h;
};
const online = h => h.page.evaluate(() => dispatchEvent(new Event('online')));
Promise.all([
  (async () => { const q = [{ id: 'q1', t: 1, k: {}, data: [{ range: 'Targets!B8', values: [['80']] }] }];
    const h = await run('coach view, own change waits', { ls: { 'gl.queue': q, 'gl.cview': { id: 'lifter', name: 'L', who: 'Alex', at: 1 } } }, async h => { h.state.mode = 'ok'; await online(h); });
    check('coach view: the own change still waits, nothing is sent', await h.ev('queue.length') === 1 && !h.writes.length, h.writes); await h.browser.close(); })(),
  (async () => { const h = await run('Google busy at the second try', {}, async (h, N) => { N.bad = 2; h.state.mode = 'ok'; await online(h); });
    check('Google busy: no error bar stays', !(await h.page.textContent('#banner')).trim(), await h.page.textContent('#banner')); await h.browser.close(); })(),
  (async () => { const h = await run('cursor in the feedback box', {}, async h => { await h.ev('openFeedback()'); await h.page.waitForTimeout(500); await h.page.focus('#fbtext'); await h.page.keyboard.type('half a no'); h.state.mode = 'ok'; await online(h); });
    const f = await h.page.evaluate(() => [document.activeElement.id, document.getElementById('fbtext').value]); check('feedback box: the text and the cursor stay', f.join() === 'fbtext,half a no', f); await h.browser.close(); })(),
]).catch(e => { check('the run ends', false, String(e)); process.exit(1); });
