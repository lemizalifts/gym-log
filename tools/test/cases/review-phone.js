// US26 (Kyle 24 Dec): Progress > Review on the phone: the week as a sheet, This week beside Coach says, one line per card; the PC keeps its cards.
const { open, check } = require('../lib.js');
const put = (r, o) => { while (r.length < 70) r.push(''); for (const [k, v] of Object.entries(o)) r[+k] = v; };
const mut = D => { D.log.forEach(r => { if (r[0] === '1' && r[1] !== 'D2') { put(r, { 7: '40', 8: '10', 9: '2', 10: '9', 11: '1', 29: '40', 30: '40' }); } });
  while (D.review.length < 3) D.review.push([]); put(D.review[1], { 0: '1', 53: 'ADD', 57: 'HOLD' });
  D.daily.forEach((r, i) => { if (i < 14) put(r, { 8: (82 + i / 10).toFixed(1), 11: String(150 + i), 28: '7.5' }); }); };
const row = (P, n) => P.evaluate(n => [...[...document.querySelectorAll('.rewk tr')].find(r => r.cells[0].textContent.startsWith(n)).cells].slice(1).map(c => (c.querySelector('[aria-hidden]') || c).textContent), n);
const heads = P => P.evaluate(() => [...document.querySelectorAll('#view > :is(.rix,.sunrv) h2')].map(e => e.textContent).sort().join());
(async () => { let h = await open({ now: '2026-12-20T18:00:00', hash: '#progress/review', token: true, mut }), P = h.page;
  await P.setViewportSize({ width: 390, height: 844 }); const i0 = await h.ev('(rows.forEach(r => { r.hard = r.week === 1 && r.day !== "D2" ? String(r.sets) : ""; }), pWeek = 1, render(), riI0(1))'); await P.waitForTimeout(700);
  check('order: sheet, two halves, Sunday review, then lines', await P.evaluate(() => { const v = [...document.querySelector('#view').children]; return v[0].matches('.rewk') && v[1].matches('.retwo') && v[2].matches('.sunrv.stln') && v.slice(3).every(e => e.matches('.rix.stln')); }), await P.evaluate(() => [...document.querySelector('#view').children].map(e => e.className)));
  const s = await row(P, 'Session'), hard = await row(P, 'Hard'), kg = await row(P, 'Weight'); check('the sheet names the sessions and shows each day', s[0] === 'LA' && s[6] === '–' && kg.every((v, k) => +v === +(82 + (i0 + k) / 10).toFixed(1)) && (await row(P, 'Sleep'))[2] === '7.5' && (await row(P, 'Protein'))[1] === String(151 + i0), { s, kg });
  check('hard sets only on days that were trained, and they add up to the total', +hard[0] > 0 && hard[1] === '' && (await P.evaluate(() => parseInt(document.querySelector('.retwo p').textContent))) === hard.reduce((a, x) => a + +x, 0), hard);
  check('open decisions: the Sunday review is open and says how many', await P.evaluate(() => document.querySelector('.sunrv details').open && /^\d decisions? to make$/.test(document.querySelector('.sunrv summary span').textContent)));
  const half = () => P.evaluate(() => document.querySelector('.retwo h2').textContent), hw = await half(); await h.ev('(pWeek = progWeekDefault(), render(), 1)'); await P.waitForTimeout(200); const hn = await half(); await h.ev('(pWeek = 1, render(), 1)'); await P.waitForTimeout(200);
  check('This week only for the week of today, else its number', await h.ev('progWeekDefault()') === 1 ? hw === 'This week' : hw === 'Week 1' && hn === 'This week', [hw, hn]);
  check('Coach says counts the set changes', /1 set change/.test(await P.evaluate(() => document.querySelector('.retwo').innerText)));
  check('a day not logged asks for the reason on its line', /add a reason/.test(await P.evaluate(() => document.querySelector('[data-ri="5"] summary').textContent)));
  await P.click('.sunrv summary'); await P.waitForTimeout(150); await h.ev('(render(), 1)'); await P.waitForTimeout(150); check('a line the person closed stays closed after a redraw', await P.evaluate(() => !document.querySelector('.sunrv details').open));
  await P.click('[data-ri="5"] summary'); await P.click('[data-ri="5"] [data-v="travel"]'); await P.waitForTimeout(300); check('the reason is kept and the line stays open', await P.evaluate(() => document.querySelector('[data-ri="5"] details').open && document.querySelector('[data-ri="5"] [data-v="travel"]').matches('.on')));
  for (const w of [320, 390]) { await P.setViewportSize({ width: w, height: 700 }); await P.waitForTimeout(300); check(w + ' px: nothing too wide or cut', await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth && ![...document.querySelectorAll('.rewk td,.rewk th,.retwo p')].some(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth))); }
  const phone = await heads(P); await P.setViewportSize({ width: 1440, height: 900 }); await P.waitForTimeout(800); const pc = await heads(P);
  check('PC keeps its cards, and the phone holds each of them', pc === phone && !(await P.evaluate(() => document.querySelector('.stl,.rewk'))), { pc, phone });
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2026-12-20T18:00:00', hash: '#progress/review', token: true, mut, settings: { calm: true } }); await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(900);
  check('Hide weight and calories: no weight row', await h.page.evaluate(() => !!document.querySelector('.rewk') && !/Weight/.test(document.querySelector('.rewk').textContent))); check('no errors (calm)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
