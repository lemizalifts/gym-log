/* 1.100.0: Powerlifting section, part 1 (Progress > SBD): countdown home, today's top set, peaking blocks, forecast, milestones, points. */
const { open, check } = require('../lib.js');
const fill = (v, plain, load, sets) => { while (v.length < 47) v.push(''); if (plain) v[26] = plain; v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
// squat, bench and deadlift logged in weeks 1 to 4, a little heavier each week
const mut = D => { [['D1', 'Squat', 150], ['D2', 'Bench press', 100], ['D3', 'Deadlift', 180]].forEach(([d, n, w0]) => { for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) fill(r, n, String(w0 + 2.5 * w), [['3', '2']]); } }); };
(async () => {
  let h = await open({ now: '2026-12-17T19:00:00', hash: '#progress/pl' });
  await h.page.waitForTimeout(500);
  check('empty state with no lift logged', await h.page.evaluate(() => /Log a squat/.test(document.querySelector('#view').innerText) && document.querySelectorAll('#view .plx').length === 1));
  check('no errors (empty)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ now: '2027-01-14T19:00:00', hash: '#progress/pl', mut, settings: { std: 'm' } });
  await h.page.waitForTimeout(600);
  const P = h.page;
  check('SBD tab is in Progress', await P.evaluate(() => !!document.querySelector('#top .seg a.on[href="#progress/pl"]')));
  check('six cards', await P.evaluate(() => document.querySelectorAll('#view .plx').length === 6), await P.evaluate(() => document.querySelectorAll('#view .plx').length));
  const d = JSON.parse(await h.ev('JSON.stringify((() => { const d = plData(), B = compBest(); return { keys: Object.keys(d), same: ["squat", "bench", "deadlift"].every(k => Math.abs(d[k].e1 - B[k].e1) < 1e-9), n: d.bench.series.length, rep3: d.bench.rep[3], up: d.bench.series[3][1] > d.bench.series[0][1] }; })())'));
  check('three lifts, same max as the scoreboard', d.keys.length === 3 && d.same, d);
  check('one best per week, heaviest triple found', d.n === 4 && d.rep3 === 110 && d.up, d);
  check('top set is a 2.5 kg step below the max', await h.ev('(() => { const o = plData().bench, w = plN25(plLoadFor(o, o.e1, 3, 2)); return w % 2.5 === 0 && w < o.e1 && w > o.e1 * 0.7; })()'));
  // meet date and goal
  await P.evaluate(() => document.querySelector('[data-pl=edit]').click()); await P.waitForTimeout(150);
  await P.evaluate(() => { const i = document.querySelector('[data-plf=date]'); i.value = '2027-03-11'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await P.waitForTimeout(150);
  await P.evaluate(() => { const i = document.querySelector('[data-plf="goal:bench"]'); i.value = '121'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await P.waitForTimeout(150);
  check('meet date and goal are saved', await h.ev('settings.pl.date === "2027-03-11" && settings.pl.goal.bench === 120 && JSON.parse(localStorage.getItem("gl.settings")).pl.date === "2027-03-11"'));
  check('countdown shows 56 days', await P.evaluate(() => document.querySelector('.plhome .plbig').textContent === '56'));
  await P.evaluate(() => document.querySelector('[data-pl=lift][data-v=bench]').click()); await P.waitForTimeout(150);
  const pk = JSON.parse(await h.ev('JSON.stringify((() => { const p = plPeak(plData().bench, 8); return { n: p.W.length, last: p.W[7].b, blocks: p.blocks.map(b => b[1]), goal: p.goal, rise: p.W[5].kg > p.W[0].kg, max: Math.max(...p.W.map(w => w.kg)) }; })())'));
  check('8 weeks: taper last, blocks add up, loads rise and stay under the goal', pk.n === 8 && pk.last === 'tap' && pk.blocks.reduce((a, b) => a + b, 0) === 8 && pk.goal === 120 && pk.rise && pk.max < 120, pk);
  check('block bar has 8 weeks', await P.evaluate(() => document.querySelectorAll('.plbar button').length === 8));
  await P.evaluate(() => document.querySelectorAll('.plbar button')[7].click()); await P.waitForTimeout(150);
  check('tapping a week shows it', await P.evaluate(() => /Week 8 · Taper/i.test(document.querySelector('#view').innerText)));
  const f = JSON.parse(await h.ev('JSON.stringify((() => { const o = plData().bench, F = plForecast(o, 12); return { sl: F.sl, at: F.at, e: o.e1 }; })())'));
  check('forecast rises with a rising log, held to 0.5% a week', f.sl > 0 && f.at > f.e && f.sl <= f.e * 0.005 + 1e-9, f);
  check('trend chart drawn with a goal line', await P.evaluate(() => !!document.querySelector('svg.pltrend polyline') && /GOAL 120/.test(document.querySelector('svg.pltrend').textContent)));
  check('next milestone beats the estimated max', await h.ev('(() => { const o = plData().bench, m = document.querySelector(".plx .plbox .plbig"); const c = [5, 3, 2, 1].map(r => Math.max((o.rep[r] || 0) + 2.5, plUp25(plLoadFor(o, o.e1, r, 0) + 0.01))); return c.every((t, i) => t * 100 / pctFor(countedReps([5, 3, 2, 1][i], 0), o.fam) > o.e1); })()') && await P.evaluate(() => /kg on your best/i.test(document.querySelector('#view').innerText)));
  check('ladder has 4 rungs ending at the goal', await P.evaluate(() => { const r = document.querySelectorAll('.plrungs > div'); return r.length === 4 && /^120 × 1/.test(r[0].querySelector('b').textContent); }));
  const pts = JSON.parse(await h.ev('JSON.stringify([600 * plDotsK("m", 83), 600 * plWilksK("m", 83), 600 * plGlK("m", 83), 400 * plDotsK("f", 63)])'));
  check('DOTS, Wilks and IPF GL match published values', Math.abs(pts[0] - 405.05) < 0.05 && Math.abs(pts[1] - 400.50) < 0.05 && Math.abs(pts[2] - 83.06) < 0.02 && pts[3] > 420 && pts[3] < 440, pts);
  check('points card shows three scores', await P.evaluate(() => [...document.querySelectorAll('.plx h2')].some(x => x.textContent === 'Points') && /DOTS[\s\S]*IPF GL[\s\S]*Wilks/.test(document.querySelector('#view').innerText)));
  check('no page wider than the phone', await P.evaluate(() => document.documentElement.scrollWidth <= 390));
  check('no errors', !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
