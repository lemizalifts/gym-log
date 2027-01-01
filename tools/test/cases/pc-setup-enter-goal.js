// Setup on a PC: Enter after a click on a goal goes on and keeps the goal (finding 76).
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ ls: { 'gl.onboarded': false }, vp: [1833, 1000] }), p = h.page; await p.waitForSelector('#onboard.obpc .op-rail', { timeout: 8000 });
  const st = () => h.ev('({ g: ob.goals.slice(), k: (document.querySelector("#onboard .op-page:not(.leaving) .op-kick") || {}).textContent })');
  await p.evaluate(() => [...document.querySelectorAll('#onboard .op-rs')].length); await h.ev('ob.goals = []');
  const go = async () => { await p.click('#onboard .op-page:not(.leaving) #obpGo'); await p.waitForTimeout(450); };
  await go(); await p.fill('#obpName', 'Sam Test'); await p.click('[data-pk=gender][data-v=male]').catch(() => {}); await p.fill('[data-tn=by]', '1995'); await p.dispatchEvent('[data-tn=by]', 'input'); await go();
  await p.click('[data-pk=act][data-v=desk]'); await go();
  const T = '#onboard .op-page:not(.leaving) .op-tile'; const s0 = await st(); await h.ev('ob.goals = []');
  await p.click(T + ' >> nth=1'); const s1 = await st(); await p.keyboard.press('Space'); const sp = await st(); await p.keyboard.press('Enter'); const s2 = await st();
  check('on the goals page, a click picks a goal', /Step 3/.test(s0.k) && s1.g.length === 1, [s0, s1]);
  check('CONTROL Space takes the goal off, Enter on a goal that is off picks it', !sp.g.length && s2.g.length === 1 && /Step 3/.test(s2.k), [sp, s2]);
  await p.keyboard.press('Enter'); await p.waitForTimeout(500); const s3 = await st();
  check('Enter on a picked goal goes on and keeps it', s3.g.length === 1 && /Step 4/.test(s3.k), s3);
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
