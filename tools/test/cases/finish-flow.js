// Kyle 16 Dec 18:47: Finish session at the end of the last exercise; the done screen shows right after the last set; the recap Sticker opens.
const { open, check, logSet } = require('../lib.js');
(async () => { const h = await open({ now: '2026-12-14T09:00:00', hash: '#train' }); await h.page.waitForTimeout(300);
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200);
  const i0 = await h.ev('rows.indexOf(dayRows(week, day)[0])'); await logSet(h, i0, 0, 8, 2, 100); await h.page.waitForTimeout(800);
  const where = await h.ev(`(() => { const rs = dayRows(week, day), sl = slides(rs), g = sl[sl.length - 1]; const el = document.querySelector('.lastfin'); return { n: document.querySelectorAll('.lastfin').length, under: !!el && !!el.closest('.addcard') && !!(document.querySelector('.card[data-i="' + rows.indexOf(g[g.length - 1]) + '"]').compareDocumentPosition(el) & 4) }; })()`);
  check('one Finish button, under the last exercise of the list', where.n === 1 && where.under, where);
  await h.page.evaluate(() => document.querySelector('.lastfin').click()); await h.page.waitForTimeout(900);
  const done = await h.page.evaluate(() => !!document.querySelector('.sdone')); check('Finish shows the done screen at once', done, done);
  const stk = await h.page.evaluate(() => { const b = document.querySelector('#nutshell [data-act=sticker]'); if (b) b.click(); return !!b; }); await h.page.waitForTimeout(1500);
  const open2 = await h.page.evaluate(() => { const s = document.getElementById('sticker'); return !!s && s.classList.contains('on') && !!s.querySelector('img.stkimg'); });
  check('recap Sticker button opens the sticker sheet', stk && open2, [stk, open2]);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // all planned sets logged -> the done screen comes without leaving the day
  const g = await open({ now: '2026-12-14T09:00:00', hash: '#train' }); await g.page.waitForTimeout(300);
  await g.ev(`(() => { const rs = dayRows(week, day); rs.forEach((x, j) => { if (j === rs.length - 1) { for (let k = 0; k < x.sets - 1; k++) x.s[k] = { reps: '8', rir: '2', load: '50', part: '', side: '', v: '', split: '' }; } else { for (let k = 0; k < x.sets; k++) x.s[k] = { reps: '8', rir: '2', load: '50', part: '', side: '', v: '', split: '' }; } }); curEx = slides(rs).length - 1; render(); })()`); await g.page.waitForTimeout(400);
  const last = await g.ev(`(() => { const rs = dayRows(week, day), x = rs[rs.length - 1]; return [rows.indexOf(x), x.sets - 1]; })()`);
  await logSet(g, last[0], last[1], 8, 2, 50); await g.page.waitForTimeout(1500);
  // 1.219.0 (Kyle 19 Dec, FK3; deliberate spec change): the last planned set shows the Plan done bar; Finish opens the done screen
  const bar = await g.page.evaluate(() => !!document.querySelector('.fkbar') && !document.querySelector('.sdone')); check('last planned set saved: the Plan done bar shows on Train', bar, bar);
  // RW123 (Kyle 20 Dec, deliberate spec change): the bar's Finish button is now a "Slide to finish" slider; Enter on it finishes too
  await g.page.focus('.fkbar .fkslide'); await g.page.keyboard.press('Enter'); await g.page.waitForTimeout(1300);
  const d2 = await g.page.evaluate(() => !!document.querySelector('.sdone')); check('Slide to finish on the bar shows the done screen', d2, d2);
  check('no errors (2)', !g.errs.length, g.errs.slice(0, 3)); await g.browser.close(); })();
