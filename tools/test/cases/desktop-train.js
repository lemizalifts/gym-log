// D14 = DT1 + D2B notes (Kyle 16 Dec): web Train side panel with setup, cue and session numbers; compact gym question; Session tools link.
const { open, check } = require('../lib.js');
(async () => { const h = await open({ now: '2027-01-08T10:00:00', hash: '#train' });
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(600);
  const r = await h.page.evaluate(() => ({ dsk: document.documentElement.classList.contains('dsk'), kpis: [...document.querySelectorAll('.tinfo .tkpis span')].map(e => e.textContent), tools: !!document.querySelector('#side a[data-dtools]') }));
  check('web Train shows sets, time and moved', r.dsk && r.kpis.join() === 'Sets,Time,Moved', r);
  check('side bar has a Session tools link', r.tools, r);
  await h.page.evaluate(() => document.querySelector('#side a[data-dtools]').click()); await h.page.waitForTimeout(400);
  check('Session tools link opens the tools', await h.page.evaluate(() => !!document.querySelector('#tools.on')));
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(600);
  check('phone has no side panel', await h.page.evaluate(() => !document.documentElement.classList.contains('dsk') && !document.querySelector('.tinfo')));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
