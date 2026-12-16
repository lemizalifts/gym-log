/* 1.124.0 (Kyle 16 Dec): the partials strip shows an arrow at the right edge that it scrolls, and the arrow goes at the end. */
const { open } = require('../lib.js');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  const h = await open({ hash: '#train' });
  await h.page.waitForTimeout(900);
  await h.ev('const x = rows.find(r => r.week === 1 && r.day === "D1"); x.name = x.name + " (LP)"; week = 1; day = "D1"; curEx = 0; render(); 1');
  await h.page.waitForTimeout(500);
  const st = await h.page.evaluate(() => { const w = document.querySelector('.rollw'); if (!w) return null; const a = getComputedStyle(w, '::after'); return { content: a.content, op: a.opacity, n: w.querySelectorAll('button').length }; });
  ok(st && /›/.test(st.content) && st.op === '1' && st.n === 12, 'arrow shows on the partials strip ' + JSON.stringify(st));
  await h.page.evaluate(() => { const r = document.querySelector('.rollw .roll'); r.scrollLeft = r.scrollWidth; r.dispatchEvent(new Event('scroll')); });
  await h.page.waitForTimeout(350);
  ok(await h.page.evaluate(() => document.querySelector('.rollw').classList.contains('end')), 'arrow goes when scrolled to the end');
  await h.page.evaluate(() => { const r = document.querySelector('.rollw .roll'); r.scrollLeft = 0; r.parentElement.classList.remove('end'); r.closest('.card').scrollIntoView(); });
  await (await h.page.$('.finrow')).screenshot({ path: '/tmp/partials.png' });
  ok(!h.errs.length, 'no page errors ' + h.errs.join(' | '));
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
