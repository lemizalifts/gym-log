// Kyle 18 Dec 14:22: with nothing logged, the Strength score shows an empty body map and every muscle as "Not ranked yet";
// SBD works without a logged session: typed bests stand in until a lift is logged.
const { open, check } = require('../lib.js');
const clear = D => { D.log.forEach(r => { for (let k = 7; k < r.length; k++) r[k] = ''; }); };
(async () => { let h = await open({ hash: '#progress/overview', token: true, mut: clear });
  await h.page.waitForTimeout(600);
  const s = await h.page.evaluate(() => ({ map: !!document.querySelector('.ssempty svg.body'), rows: document.querySelectorAll('.ssempty .sglist button').length, txt: (document.querySelector('.ssempty .sst') || {}).textContent }));
  check('empty Strength score shows the body map', s.map, s);
  check('every muscle listed as Not ranked yet', s.rows >= 12 && s.txt === 'Not ranked yet', s);
  await h.page.evaluate(() => { location.hash = '#progress/pl'; }); await h.page.waitForTimeout(500);
  check('SBD with nothing logged offers 3 boxes for typed bests', await h.page.evaluate(() => document.querySelectorAll('.plempty [data-plf^="start:"]').length === 3));
  for (const [k, v] of [['squat', '180'], ['bench', '120'], ['deadlift', '220']]) { await h.page.fill(`[data-plf="start:${k}"]`, v); await h.page.press(`[data-plf="start:${k}"]`, 'Tab'); await h.page.waitForTimeout(250); }
  const p = await h.page.evaluate(() => ({ empty: !!document.querySelector('.plempty'), cards: document.querySelectorAll('#view>.card').length, att: /Attempt plan/.test(document.getElementById('view').textContent) }));
  p.st = await h.ev('settings.pl.start');
  check('typed bests open the full SBD page', !p.empty && p.cards > 5 && p.att, p);
  check('typed bests are saved', p.st && p.st.squat === 180 && p.st.bench === 120 && p.st.deadlift === 220, p.st);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
