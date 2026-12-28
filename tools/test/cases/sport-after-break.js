// Sport goal: no planned Hard work right after a break from cardio (Rulebook C5, C8). 84 days off is a new start.
const { open, check } = require('../lib.js');
const NOW = '2026-12-29T09:00:00', ago = n => new Date(Date.UTC(2026, 11, 29 - n)).toISOString().slice(0, 10), row = (n, eff = 'mod') => [ago(n), 'Other', 40, eff, 'Football', '', '18:00'];
const wk = (from, to) => { const o = []; for (let n = from; n >= to; n -= 3) o.push(row(n, n % 2 ? 'hard' : 'mod')); return o; };
(async () => {
  const h = await open({ fast: true, now: NOW, hash: '#plan/cardio', token: true, settings: { goals: ['sport'], styles: ['pump'], cardioPlan: false } }); await h.ev('ttLoad().then(() => 1)'); await h.ev('rows.splice(0); setTab = true');
  const plan = async (cardio, set = {}, at = 1) => h.ev(`(() => { Object.assign(settings, { age: "30", exp: "", sport: { start: "${ago(300)}" } }, ${JSON.stringify(set)}); D.cardio = ${JSON.stringify(cardio)}; D.cdAt = ${at}; render();
    return { wait: sportWait(), hard: ttApi.weekPlan(new Date(2027, 0, 5)).flatMap(d => d.goal || []).filter(g => g.hard || g.fast).length, txt: ($("view").textContent.match(/Fast work(In \\d+ weeks?|Sprints and jumps)/) || [])[1], start: settings.sport.start }; })()`);

  let p = await plan(wk(299, 120));
  check('120 days off: no sprints and no hard session next week, 4 weeks to go', p.wait === 4 && !p.hard && p.txt === 'In 4 weeks', p);
  check('the saved start stays as it was', p.start === ago(300), p);
  p = await plan(wk(299, 120), { age: '64' });
  check('120 days off at 64: 8 weeks', p.wait === 8 && !p.hard, p);
  p = await plan([...wk(299, 120), row(15), row(8), row(2)]);
  check('15 days after the return: 2 weeks to go', p.wait === 2 && !p.hard, p);
  p = await plan([...wk(299, 120), row(29), row(20), row(9), row(1)]);
  check('CONTROL 29 days after the return: sprints are back', p.wait === 0 && p.hard > 0, p);
  p = await plan([...wk(299, 120), row(8), row(2, 'hard')]);
  check('CONTROL a Hard session logged after the return ends the wait, as for a new user', p.wait === 0 && p.hard > 0, p);

  p = await plan([...wk(299, 120), row(-30, 'hard')]);
  check('a row with a future date, typed by mistake, does not end the wait', p.wait === 4 && !p.hard, p);
  p = await plan(wk(299, 40));
  check('40 days off: no hard work yet', p.wait === 1 && !p.hard && p.txt === 'In 1 week', p);
  p = await plan(wk(299, 40).map(r => [...r.slice(0, 3), 'mod', ...r.slice(4)]));
  check('40 days off, never a Hard session logged: no hard work yet', p.wait === 1 && !p.hard, p);
  p = await plan([...wk(299, 40), row(3)]);
  check('3 days after a break of 5 weeks: still no hard work', p.wait === 1 && !p.hard, p);
  p = await plan([...wk(299, 40), row(8), row(4)]);
  check('CONTROL 8 days after a break of 4 weeks: hard work is back', p.wait === 0 && p.hard > 0, p);
  p = await plan(wk(299, 18));
  check('CONTROL 18 days off: no change (a Hard session in the last 28 days = used to Hard work)', p.wait === 0 && p.hard > 0, p);
  p = await plan([]);
  check('CONTROL nothing logged since the start 300 days ago: no change', p.wait === 0 && p.hard > 0, p);
  p = await plan(wk(20, 5), { sport: { start: ago(10) } });
  check('CONTROL new goal, used to Hard work: no wait', p.wait === 0 && p.hard > 0, p);
  for (const [last, want] of [[27, 0], [28, 1], [83, 1], [84, 4]]) { p = await plan([...wk(299, last), row(last, 'hard')]); check(`${last} days off: wait ${want}`, p.wait === want, p); }
  for (const [n, want] of [[6, 1], [7, 0]]) { p = await plan([...wk(299, 40), row(n)]); check(`${n} days after the return: wait ${want}`, p.wait === want, p); }
  p = await plan([row(8), row(2), ...wk(299, 120)]);
  check('rows out of date order: the break still counts', p.wait === 3 && !p.hard, p);
  p = await plan([row(200), row(100), row(80), row(60), row(40), row(20), row(1)], { sport: { start: ago(10) } });
  check('a return from before the goal start does not shorten the wait', p.wait === 3, p);
  p = await plan([], {}, 0);
  check('a phone that has no log yet, or whose read failed: no hard work', p.wait > 0 && !p.hard, p);
  p = await h.ev('(D.cardio = null, sportWait())');
  check('CONTROL a sheet with no Cardio tab: no change', p === 0, p);

  const full = wk(100, 1), g = await open({ fast: true, now: NOW, hash: '#today', token: true, mut: D => { delete D.cardio; }, settings: { goals: ['sport'], styles: ['pump'], cardioPlan: false, age: '30', sport: { start: ago(300) } }, google: (route, u) => u.searchParams.getAll('ranges').some(r => /^Cardio!A2/.test(r)) ? new Promise(z => setTimeout(z, 1500)).then(() => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ valueRanges: [{ values: full }] }) })) : route.abort() });
  await g.ev('window.draws = 0; new MutationObserver(() => { window.draws++; }).observe($("view"), { childList: true }); 1'); const before = await g.ev('sportWait()'); await g.ev('loadCardio().then(() => 1)'); await g.page.waitForTimeout(200);
  const after = await g.ev('[sportWait(), window.draws]'); check('Today is drawn again after the first read of the log', before === 1 && after[0] === 0 && after[1] > 0, [before, after]); await g.browser.close();
  check('no page errors', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
