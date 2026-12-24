// US42 (Kyle 24 Dec): Me on the phone as a log: counts strip, black bands, one line per setting, the look open in place, search behind its icon.
const { open, check } = require('../lib.js');
const keys = P => P.evaluate(() => [...document.querySelectorAll('#memenu .merow')].map(a => a.getAttribute('href')).join());
(async () => { const h = await open({ hash: '#me', token: true, touch: true, vp: [390, 844], settings: { name: 'Mo', goals: ['muscle'] } }), P = h.page; await P.waitForTimeout(800);
  const look = () => P.evaluate(() => [...document.querySelectorAll('.melook .on')].map(b => b.textContent).join());
  check('the look opens in place and shows the present choice', await look() === 'Auto,Nut', await look());
  await P.click('.melook button:text-is("Dark")'); await P.waitForTimeout(300); await P.click('.melook [data-skinv="raven"]'); await P.waitForTimeout(500);
  check('a tap there changes light or dark and the theme, and stays on Me', await look() === 'Dark,Raven' && await h.ev('settings.theme + settings.skin') === 'darkraven' && await P.evaluate(() => location.hash === '#me'), await look());
  await P.click('.merow[href$=look]'); await P.waitForTimeout(500); check('the line still opens the full page, with one set of theme buttons', await P.evaluate(() => location.hash === '#me/look' && !document.querySelector('.melook'))); await P.evaluate(() => { location.hash = '#me'; }); await P.waitForTimeout(500);
  await h.ev('(settings.theme = "light", settings.skin = "nut", applyTheme(), render(), 1)');
  for (const [w, ts] of [[260, ''], [320, ''], [320, 'xl'], [390, ''], [390, 'xl'], [430, 'l']]) { await P.setViewportSize({ width: w, height: 800 }); await h.ev(`(settings.ts = "${ts}", applyTheme(), render(), 1)`); await P.waitForTimeout(350);
    const r = await P.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(), s = b('.msearch input'), t = b('#top .tbtns'), h = b('#top h1'); return { side: document.scrollingElement.scrollWidth <= innerWidth, gap: Math.round(t.left - s.right), title: Math.round(s.left - h.right + (h.width - document.querySelector('#top h1').scrollWidth)), tap: Math.round(s.width) >= 44, cut: [...document.querySelectorAll('.merow b,.merow span,.mecard .kpi,.melook button')].filter(e => e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map(e => e.textContent), low: [...document.querySelectorAll('.merow')].filter(e => e.offsetHeight < 44).length }; });
    check(`${w} px ${ts || 'standard'} text: nothing cut or on top of another thing`, r.side && r.gap >= 0 && r.tap && !r.cut.length && !r.low, r); }
  await P.setViewportSize({ width: 390, height: 844 }); await h.ev('(settings.ts = "", applyTheme(), render(), 1)'); await P.waitForTimeout(300);
  await P.click('#meQ'); await P.waitForTimeout(200); check('the search icon opens to a wide box', await P.evaluate(() => document.getElementById('meQ').offsetWidth > 200)); await P.keyboard.type('height'); await P.waitForTimeout(400);
  check('it finds a setting and stays wide', await P.evaluate(() => document.getElementById('meQ').offsetWidth > 200 && document.getElementById('memenu').hidden)); await P.fill('#meQ', ''); await P.waitForTimeout(300);
  check('new notes show their orange dot', await P.evaluate(() => { const d = document.querySelector('.merow[href$=patch] .cndot'); return !d || d.offsetWidth === 8; }));
  check('every settings page has its line', await h.ev('ME_SECS.map(x => "#me/" + x[0]).sort().join()') === (await keys(P)).split(',').sort().join(), await keys(P));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const c = await open({ hash: '#me', token: true, vp: [390, 844], settings: { calm: true } }); await c.page.waitForTimeout(700);
  check('Hide weight and calories: no kg or kcal on Me', !/\d\s?(kg|lb|kcal)/.test(await c.page.evaluate(() => document.getElementById('memenu').innerText))); check('no errors (calm)', !c.errs.length, c.errs.slice(0, 3)); await c.browser.close(); })();
