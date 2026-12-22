/* Lab 2 picks, batch F: greeting by the time of day (TD1), lighter deload week (PL3), swap flip (TR6), superset breathe (TR8; on each card's ::before ring since the 22 Dec design picks). */
const { open, check } = require('../lib.js');
(async () => {
  let h = await open({ now: '2026-12-21T09:00:00', hash: '#today', vp: [1440, 900] }); await h.page.waitForTimeout(400);   // NX1 B (21 Dec): the greeting shows on the PC Today only
  const g1 = await h.page.evaluate(() => { const g = document.querySelector('.greet'); return g ? [g.textContent, g.classList.contains('typing')] : null; });
  check('morning greeting is written out the first time', g1 && /^Good morning/.test(g1[0]) && g1[1] === true, g1);
  await h.ev('render()'); await h.page.waitForTimeout(200);
  const g2 = await h.page.evaluate(() => { const g = document.querySelector('.greet'); return g ? [g.textContent, g.classList.contains('typing')] : null; });
  check('the second time it is plain text', g2 && /^Good morning/.test(g2[0]) && g2[1] === false, g2);
  check('no errors (today)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2026-12-21T19:30:00', hash: '#plan' }); await h.page.waitForTimeout(400);
  check('evening greeting text', /^<p class="greet[^>]*><span>Good evening/.test(await h.ev('greetLine()')));
  const dl = await h.ev('(() => { let w = 0; for (let k = 1; k <= 14; k++) if (isDl(k)) { w = k; break; } if (!w) return "none"; planWeek = w; render(); const a = !!document.querySelector(".dlweek .dlchip"); planWeek = 1; render(); return [w, a, !!document.querySelector(".dlweek")]; })()');
  check('a deload week has the light look and other weeks do not', dl === 'none' || (dl[1] === true && dl[2] === (dl[0] === 1)), dl);
  check('no errors (plan)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2026-12-21T09:00:00', hash: '#train' }); await h.page.waitForTimeout(400);
  const fl = await h.ev('(() => { curEx = 0; render(); const x = (slides(dayRows(week, day))[0] || [])[0]; swapFlip(x); const el = document.querySelector(`.card[data-i="${rows.indexOf(x)}"]`); return el ? el.getAnimations().length : -1; })()');
  check('the swapped card turns over', fl >= 1, fl);
  const br = await h.ev('(() => { const d = document.createElement("div"); d.className = "ssgroup"; d.innerHTML = `<section class="card">a</section><section class="card">b</section>`; document.body.append(d); const n = [...d.children].map(c => getComputedStyle(c, "::before").animationName); d.remove(); return n; })()');
  check('both cards of a superset breathe with the same animation', br[0] === 'ssBreathe' && br[1] === 'ssBreathe', br);
  check('no errors (train)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
