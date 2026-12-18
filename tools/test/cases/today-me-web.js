// Kyle 18 Dec 14:22 web feedback + DVD web note: rest-day Today in 2 wide columns (no gap), compact check-in boxes; Me fills the page. Phone unchanged.
const { open, check } = require('../lib.js');
(async () => { let h = await open({ now: '2027-01-10T10:00:00', hash: '#today', token: true });
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(700);
  const r = await h.page.evaluate(() => { const v = document.getElementById('view').getBoundingClientRect(), s = [...document.querySelectorAll('#view>details.sec')].map(e => e.getBoundingClientRect()), inp = document.querySelector('details.sec .f.tile>input').getBoundingClientRect();
    return { n: s.length, wide: s.every(b => b.width > v.width * 0.45), side: s.length === 2 && Math.abs(s[0].top - s[1].top) < 2, inp: Math.round(inp.width) }; });
  check('rest day: 2 sections side by side, each about half the page', r.n === 2 && r.wide && r.side, r);
  check('check-in boxes are compact (132 px), not full width', r.inp === 132, r);
  await h.page.evaluate(() => { location.hash = '#me'; }); await h.page.waitForTimeout(600);
  const m = await h.page.evaluate(() => { const v = document.getElementById('view').getBoundingClientRect(), main = document.getElementById('view').parentElement.getBoundingClientRect(); return { v: Math.round(v.width), main: Math.round(main.width) }; });
  check('Me fills the page width', m.v >= m.main - 80, m);
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.evaluate(() => { location.hash = '#today'; }); await h.page.waitForTimeout(700);
  const p = await h.page.evaluate(() => { const i = document.querySelector('details.sec[open] .f.tile>input, details.sec .f.tile>input'); return { dsk: document.documentElement.classList.contains('dsk'), w: i ? Math.round(i.getBoundingClientRect().width) : 0 }; });
  check('phone keeps full-width boxes', !p.dsk && p.w !== 132, p);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
