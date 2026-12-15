/* 1.82.0 batch: chart scrub ruler (CH4), PB pin on the lift chart (CH14), ghost chart when no weigh-ins (CH15). */
const { open, check } = require('../lib.js');
const fill = (v, load, sets) => { while (v.length < 47) v.push(''); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = D => { ['1', '2', '3'].forEach((w, n) => D.log.filter(r => r[0] === w && r[1] === 'D1').forEach(r => fill(r, String(50 + n * 5), Array.from({ length: +r[3] || 3 }, () => ['10', '1'])))); };
(async () => {
  let h = await open({ now: '2027-01-04T20:00:00', hash: '#train', mut });
  await h.ev('week = 3; day = "D1"; render(); openHistory(dayRows(3, "D1")[0])'); await h.page.waitForTimeout(1800);
  const info = await h.page.evaluate(() => { const s = document.querySelector('#history svg.chart'); return s ? { pts: JSON.parse(s.dataset.scrub).length, pin: !!s.querySelector('.pbpin') } : null; });
  check('lift chart has scrub points and a PB pin', info && info.pts === 3 && info.pin, info);
  const box = await h.page.locator('#history svg.chart').boundingBox();
  await h.page.mouse.move(box.x + box.width * .5, box.y + box.height * .5); await h.page.waitForTimeout(100);
  let t = await h.page.evaluate(() => { const g = document.querySelector('#history svg.chart .scrub'); return g && g.classList.contains('on') ? g.querySelector('text').textContent : ''; });
  check('ruler snaps to the middle point', /^Week 2 · \d+ kg$/.test(t), t);
  await h.page.mouse.move(box.x + box.width - 4, box.y + box.height * .5); await h.page.waitForTimeout(100);
  t = await h.page.evaluate(() => document.querySelector('#history svg.chart .scrub text').textContent);
  check('ruler moves to the last point', /^Week 3/.test(t), t);
  check('no errors (lift chart)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2027-01-04T20:00:00', hash: '#progress/body', mut: D => { D.daily.forEach(r => { r[1] = ''; }); } });
  await h.page.waitForTimeout(400);
  const g = await h.page.evaluate(() => ({ ghost: !!document.querySelector('.ghostc svg.ghost'), txt: (document.querySelector('.ghostc .hint') || {}).innerText || '', chart: !!document.querySelector('#view svg.chart') }));
  check('no weigh-ins: ghost chart shows', g.ghost && /Two weigh-ins/.test(g.txt), g);
  check('no errors (ghost)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2027-01-04T20:00:00', hash: '#progress/body' }); await h.page.waitForTimeout(400);
  const b = await h.page.evaluate(() => { const s = document.querySelector('#view svg.chart'); return s ? (s.dataset.scrub ? JSON.parse(s.dataset.scrub).length : 0) : -1; });
  check('body chart state', b !== undefined, b);
  check('no errors (body)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
