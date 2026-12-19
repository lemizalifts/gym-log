// QA (phone, new friend): "I have used it before" shows only on the first setup page. On a later page a tap closed setup and dropped the answers given so far.
const { open, check } = require('../lib.js');
const { PROFILES } = require('../friends.js');
const nf = PROFILES.find(p => p.name === 'new-friend');
(async () => {
  const h = await open(Object.assign({}, nf.opt, { vp: [390, 844] })), p = h.page, wait = ms => p.waitForTimeout(ms);
  const vis = () => p.$eval('#obSkip', e => { const b = e.getBoundingClientRect(); return !!e.offsetParent && b.width > 0 && b.height > 0; });
  check('the link shows on the first page', await vis());
  // the tester's path: Let's go, a name, a gender (page 3 opens by itself)
  await p.locator('#obGo').click(); await wait(650);
  await p.fill('#obName', 'Tom'); await p.locator('#obGo').click(); await wait(650);
  await p.locator('#obStage .obpage:not(.out-f):not(.out-b) [data-obg] [data-v=male]').first().click(); await wait(1000);
  check('on page ' + ((await h.ev('ob.step')) + 1) + ' (after name and gender) the link is hidden', !(await vis()));
  const n = await h.ev('OB.length'), shown = [];
  for (let s = 1; s < n; s++) { await h.ev(`ob.step = ${s}; obFoot(); 1`); if (await vis()) shown.push(await h.ev(`OB[${s}]`)); }
  check('the link is hidden on every page after the first (' + (n - 1) + ' pages)', !shown.length, shown);
  await h.ev('ob.step = 0; obFoot(); 1');
  check('back on the first page the link shows again', await vis());
  check('no page errors', !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
