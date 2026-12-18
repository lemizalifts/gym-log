// D34 (Kyle 18 Dec 22:35, option A): SBD links to the federations' own calendars and keeps a meet the user types in
// (date, name, federation). No meet data is copied into the app.
const { open, check } = require('../lib.js');
(async () => { const h = await open({ now: '2026-12-21T09:00:00', hash: '#progress/pl', token: true, settings: { pl: { date: '', name: '', goal: {}, start: { squat: 180, bench: 120, deadlift: 220 } } } });
  await h.page.waitForTimeout(500);
  const a = await h.page.evaluate(() => [...document.querySelectorAll('.plfind a.plfed')].map(x => ({ href: x.href, t: x.target, rel: x.rel, txt: x.textContent })));
  check('with no meet, 3 federation calendar links show', a.length === 3, a);
  check('links open in a new tab, no referrer', a.every(x => x.t === '_blank' && /noopener/.test(x.rel) && /noreferrer/.test(x.rel)), a);
  check('links go to the federation sites', a.every(x => /^https:\/\/(www\.britishpowerlifting\.org|www\.bdfpa\.co\.uk|www\.powerlifting\.sport)\//.test(x.href)), a.map(x => x.href));
  await h.page.click('[data-pl="edit"]'); await h.page.waitForTimeout(300);
  await h.page.fill('[data-plf="date"]', '2027-03-13'); await h.page.dispatchEvent('[data-plf="date"]', 'change'); await h.page.waitForTimeout(250);
  await h.page.fill('[data-plf="name"]', 'Southern Classic'); await h.page.press('[data-plf="name"]', 'Tab'); await h.page.waitForTimeout(250);
  await h.page.fill('[data-plf="fed"]', 'British Powerlifting'); await h.page.press('[data-plf="fed"]', 'Tab'); await h.page.waitForTimeout(250);
  const pl = await h.ev('settings.pl');
  check('typed meet is saved with its federation', pl.date === '2027-03-13' && pl.name === 'Southern Classic' && pl.fed === 'British Powerlifting', pl);
  check('federation box offers the federation names', await h.page.evaluate(() => document.querySelectorAll('#plfeds option').length === 3));
  await h.page.click('[data-pl="edit"]'); await h.page.waitForTimeout(300);
  const home = await h.page.evaluate(() => ({ lab: document.querySelector('.plhome .nutlabel').textContent, days: (document.querySelector('.plhome .plbig') || {}).textContent, links: document.querySelectorAll('.plfind').length }));
  check('the meet card shows name and federation', home.lab === 'Southern Classic · British Powerlifting', home);
  check('the countdown counts to the typed date (82 days)', home.days === '82', home);
  check('links hide once a meet is set and the form is closed', home.links === 0, home);
  await h.page.click('[data-pl="edit"]'); await h.page.waitForTimeout(300);
  await h.page.fill('[data-plf="fed"]', ''); await h.page.press('[data-plf="fed"]', 'Tab'); await h.page.waitForTimeout(250);
  check('an empty federation is removed', !('fed' in (await h.ev('settings.pl'))));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
