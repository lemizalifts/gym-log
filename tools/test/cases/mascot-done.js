const { open, check, logSet } = require('../lib.js');
// Mascot on the session-done sheet (1.101.0): idle clip loops and a move comes now and then; "reduce motion" gives a still picture
(async () => {
  const h = await open({ hash: '#train' });
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200);
  await logSet(h, await h.ev('rows.indexOf(dayRows(week, day)[0])'), 0, 8, 2, 100); await h.page.waitForTimeout(400);
  await h.page.evaluate(() => { Math.random = () => 0.1; });   // a move is always picked after an idle loop
  await h.ev('nutshell()');
  const first = await h.page.evaluate(() => !!document.querySelector('#nutshell .nutmascot img'));
  check('the still picture shows at once', first);
  await h.page.waitForFunction(() => (document.querySelector('#nutshell .nutmascot').__mascot || {}).frames > 20, null, { timeout: 15000 }).catch(() => {});
  await h.page.waitForTimeout(900);   // the sheet has arrived
  const a = await h.page.evaluate(() => { const m = document.querySelector('#nutshell .nutmascot'), c = m.querySelector('canvas'), r = m.getBoundingClientRect();
    return { canvas: !!c, frames: (m.__mascot || {}).frames, w: Math.round(r.width), h: Math.round(r.height), right: Math.round(innerWidth - r.right)  }; });
  check('the clips play on a canvas', a.canvas && a.frames > 20, a);
  check('he is 150 x 120 and inside the screen', a.w === 150 && a.h === 120 && a.right >= 0, a);
  await h.page.screenshot({ path: '/tmp/mascot-done-light.png' });
  await h.page.waitForFunction(() => (document.querySelector('#nutshell .nutmascot').__mascot || {}).log.length >= 3, null, { timeout: 30000 }).catch(() => {});
  const log = await h.page.evaluate(() => document.querySelector('#nutshell .nutmascot').__mascot.log);
  check('idle first, then a move, then idle again', log[0] === 'idle' && log[1] !== 'idle' && log[2] === 'idle', log);
  await h.page.evaluate(() => document.querySelector('[data-act=nutclose]').click()); await h.page.waitForTimeout(300);
  check('Done stops him and clears the box', await h.page.evaluate(() => !document.querySelector('#nutshell .nutmascot').firstChild));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
(async () => {
  const h = await open({ hash: '#train', settings: { motion: 'less', theme: 'dark' } });
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200);
  await logSet(h, await h.ev('rows.indexOf(dayRows(week, day)[0])'), 0, 8, 2, 100); await h.page.waitForTimeout(400);
  await h.ev('nutshell()'); await h.page.waitForTimeout(1500);
  const a = await h.page.evaluate(() => { const m = document.querySelector('#nutshell .nutmascot'); return { img: !!m.querySelector('img'), canvas: !!m.querySelector('canvas'), video: !!m.__mascot }; });
  check('reduce motion: a still picture, no clip is loaded', a.img && !a.canvas && !a.video, a);
  await h.page.screenshot({ path: '/tmp/mascot-done-still.png' });
  check('no errors (reduce motion)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
