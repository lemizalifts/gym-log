// US47 (Kyle 24 Dec): Plan > Week on the phone: one block per day, today open with its exercises; the PC keeps its card.
const { open, check } = require('../lib.js');
const NOW = '2026-12-16T09:00:00';
(async () => { const h = await open({ now: NOW, hash: '#plan/week', token: true, touch: true, vp: [390, 844] }), P = h.page; await P.waitForTimeout(900);
  const w = await h.ev('planWeek'), c = await h.ev('planFor(today0()).code'), n = await h.ev(`dayRows(${w}, "${c}").length`);
  check('seven days, one open: today', await P.evaluate(() => document.querySelectorAll('.wkp .dayrow').length === 7 && document.querySelectorAll('.wko').length === 1 && document.querySelector('.dayrow.today').nextElementSibling.className === 'wko'));
  check('today lists every exercise of the day', n > 2 && await P.evaluate(() => document.querySelectorAll('.wko li').length) === n, n);
  check('a day to come shows its sets and minutes', await P.evaluate(() => [...document.querySelectorAll('.dayrow.today ~ .dayrow:not(.rest) .wkr')].every(e => /\d+ sets · ~\d+ min/.test(e.textContent))));
  await h.ev(`(dayRows(${w}, "${c}")[0].s[0].reps = "8", render(), 1)`); check('a started day says how many sets are done', /Started/i.test(await P.innerText('.dayrow.today')) && /1 of \d+ sets/.test(await P.innerText('.dayrow.today')), await P.innerText('.dayrow.today'));
  await P.click('.wko .swbtn'); await P.waitForTimeout(400); check('Change days opens the day swap', await P.evaluate(() => [...document.querySelectorAll('.sheet.on,.on[role=dialog],.on [role=dialog]')].length > 0)); await P.keyboard.press('Escape'); await P.evaluate(() => document.querySelectorAll('.sheet.on').forEach(e => e.classList.remove('on'))); await P.waitForTimeout(400);
  const short = on => h.ev(`(ls.set("gl.mode", ${on} ? { "${w}|${c}": { lpd: 1 } } : {}), week = ${w}, day = "${c}", applyMode(), render(), 1)`); await short(true);
  const sk = await P.evaluate(() => [...document.querySelectorAll('.wko li span')].map(e => e.textContent)); check('a short session names the lifts it skips', sk.includes('Skip today') && !sk.some(t => /^0 /.test(t)), sk); await short(false);
  check('Hold progress is on the page', await P.isVisible('#holdcard [data-act=hold]'));
  await h.ev('(planWeek = planWeek + 1, render(), 1)'); check('another week: no open day, Change days is under the week', await P.evaluate(() => !document.querySelector('.wko') && !!document.querySelector('.wkp>.swbtn'))); await h.ev('(planWeek = planWeek - 1, render(), 1)');
  for (const [v, ts] of [[260, ''], [320, ''], [320, 'xl'], [390, 'xl'], [430, 'l'], [768, '']]) { await P.setViewportSize({ width: v, height: 700 }); await h.ev(`(settings.ts = "${ts}", applyTheme(), render(), 1)`); await P.waitForTimeout(300);
    const r = await P.evaluate(() => ({ side: document.scrollingElement.scrollWidth <= innerWidth, cut: [...document.querySelectorAll('.wkb,.wkb b,.wkr span,.wko li b,.wkbt .btn')].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent), out: [...document.querySelectorAll('.wkbt .btn')].filter(b => b.getBoundingClientRect().right > document.querySelector('.wko').getBoundingClientRect().right).length }));
    check(`${v} px ${ts || 'normal'}: nothing cut, no sideways scroll`, r.side && !r.cut.length && !r.out, r); }
  await P.setViewportSize({ width: 390, height: 844 }); await P.click('.wko [data-act=totrain]'); await P.waitForTimeout(500); check('Train opens this session', await h.ev('location.hash === "#train" && day') === c);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const p = await open({ now: NOW, hash: '#plan/week', token: true, vp: [1440, 900] }); await p.page.waitForTimeout(800); check('PC keeps its card', await p.page.evaluate(() => !document.querySelector('.wkp') && !!document.querySelector('#view .card .dayrow'))); check('no errors (PC)', !p.errs.length, p.errs.slice(0, 3)); await p.browser.close();
})();
