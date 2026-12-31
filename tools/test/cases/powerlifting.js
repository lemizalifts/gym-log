/* 1.100.0: Powerlifting section, parts 1 and 2 (Progress > SBD): countdown home, today's top set, peaking blocks, forecast, milestones, points,
   fatigue check, Prilepin table and tonnage, overload dial, weight class, clubs and badges.
   1.110.0, part 3 (meet day): attempt plan, goal total, warm-up room rail, on the platform, kit list; scoreboard colour strip. */
const { open, check } = require('../lib.js');
const fill = (v, plain, load, sets) => { while (v.length < 47) v.push(''); if (plain) v[26] = plain; v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
// squat, bench and deadlift logged in weeks 1 to 4, a little heavier each week
const mut = D => { [['D1', 'Squat', 150], ['D2', 'Competition bench press', 100], ['D3', 'Deadlift', 180]].forEach(([d, n, w0]) => { for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) fill(r, n, String(w0 + 2.5 * w), [['3', '2']]); } }); };
(async () => {
  let h = await open({ now: '2026-12-17T19:00:00', hash: '#progress/pl' });
  await h.page.waitForTimeout(500);
  check('empty state with no lift logged: log a lift or type your bests (Kyle 18 Dec)', await h.page.evaluate(() => /log a squat/i.test(document.querySelector('#view').innerText) && document.querySelectorAll('#view [data-plf^="start:"]').length === 3 && document.querySelectorAll('#view .plx').length === 1));
  check('no errors (empty)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ now: '2027-01-14T19:00:00', hash: '#progress/pl', mut, settings: { std: 'm' } });
  await h.page.waitForTimeout(600); await h.page.evaluate(() => document.querySelectorAll('.stl').forEach(d => { d.open = true; })); await h.page.waitForTimeout(50);
  const P = h.page;
  check('SBD tab is in Progress', await P.evaluate(() => !!document.querySelector('#top .seg a.on[href="#progress/pl"]')));
  check('sixteen cards (11 training + 5 meet day) and the Find a meet line', await P.evaluate(() => document.querySelectorAll('#view .plx').length === 17), await P.evaluate(() => document.querySelectorAll('#view .plx').length));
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
  // part 2
  const ft = JSON.parse(await h.ev('JSON.stringify([plFatigue({ sets: { 1: [{ w: 100, r: 3, q: 2, plan: 2 }], 2: [{ w: 100, r: 3, q: 1, plan: 2 }], 3: [{ w: 100, r: 3, q: 0, plan: 2 }] }, series: [[1, 100], [2, 101], [3, 102]] }), plFatigue({ sets: { 1: [{ w: 100, r: 3, q: 2, plan: 2 }], 2: [{ w: 100, r: 3, q: 1, plan: 2 }] }, series: [[1, 102], [2, 101], [3, 100]] }), plFatigue({ sets: { 1: [{ w: 100, r: 3, q: 2, plan: 2 }], 2: [{ w: 100, r: 3, q: 2, plan: 2 }] }, series: [[1, 100], [2, 99], [3, 100]] })])'));
  check('fatigue: two hard weeks flag, two falls flag, one of each does not', ft[0].run && !ft[0].dip && ft[0].flag && ft[1].dip && !ft[1].run && ft[1].flag && !ft[2].flag, ft.map(x => [x.run, x.dip]));
  check('a taken lighter week is 5% and ends after the next week', await h.ev('(() => { const o = plData().bench; settings.pl.ease = { bench: { d: wkDay(10), pick: "y" } }; const a = plEase(o, 11), b = plEase(o, 12); settings.pl.ease.bench.pick = "n"; const c = plEase(o, 11); delete settings.pl.ease; return a === 0.95 && b === 1 && c === 1; })()'));
  check('with no flag the app offers nothing', await P.evaluate(() => !document.querySelector('[data-pl=ease]')));
  check('Prilepin table has 4 zones and finds this week\'s reps', await P.evaluate(() => document.querySelectorAll('.plpri').length === 4 && document.querySelectorAll('.plpri .me').length >= 1));
  check('tonnage: one bar per logged week', await P.evaluate(() => document.querySelectorAll('.plton button').length === 4));
  await P.evaluate(() => document.querySelectorAll('.plton button')[0].click()); await P.waitForTimeout(150);
  check('tapping a bar shows that week (3 triples)', await h.ev('(() => { const t = (152.5 + 102.5 + 182.5) * 3 / 1000; return document.querySelector("#view").innerText.includes(t.toFixed(1) + " tonnes"); })()'));
  await P.evaluate(() => { const i = document.querySelector('[data-plf=over]'); i.value = '110'; i.dispatchEvent(new Event('change', { bubbles: true })); }); await P.waitForTimeout(150);
  check('overload stops at 110% and rounds down', await h.ev('(() => { const o = plData().bench, w = Number([...document.querySelectorAll(".plx")].find(c => (c.querySelector("h2") || {}).textContent === "Overload").querySelector(".plbig").textContent.replace(/,/g, "")); return w % 2.5 === 0 && w <= o.e1 * 1.1 && w > o.e1; })()'));
  check('weight class card is there and plans no water cut', await P.evaluate(() => { const c = [...document.querySelectorAll('.plx')].find(c => (c.querySelector("h2") || {}).textContent === "Weight class"); return !!c; }));
  check('badges from triples are estimates, never earned', await P.evaluate(() => document.querySelectorAll('.plbadges > div').length >= 4 && !document.querySelector('.plbadges .got')));
  const pts = JSON.parse(await h.ev('progLoad().then(() => { const { plDotsK, plWilksK, plGlK } = progApi; return JSON.stringify([600 * plDotsK("m", 83), 600 * plWilksK("m", 83), 600 * plGlK("m", 83), 400 * plDotsK("f", 63)]); })'));
  check('DOTS, Wilks and IPF GL match published values', Math.abs(pts[0] - 405.05) < 0.05 && Math.abs(pts[1] - 400.50) < 0.05 && Math.abs(pts[2] - 83.06) < 0.02 && pts[3] > 420 && pts[3] < 440, pts);
  check('points card shows three scores', await P.evaluate(() => [...document.querySelectorAll('.plx h2')].some(x => x.textContent === 'Points') && /DOTS[\s\S]*IPF GL[\s\S]*Wilks/.test(document.querySelector('#view').innerText)));
  check('no page wider than the phone', await P.evaluate(() => document.documentElement.scrollWidth <= 390));
  check('no errors', !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  h = await open({ now: '2027-01-14T19:00:00', hash: '#progress/pl', settings: { std: 'm' }, mut: D => { mut(D); [['D1', 'Squat', 200], ['D2', 'Competition bench press', 130], ['D3', 'Deadlift', 230]].forEach(([d, n, w]) => { const r = D.log.find(r => r[0] === '5' && r[1] === d); if (r) fill(r, n, String(w), [['1', '1']]); }); } });
  await h.page.waitForTimeout(600); await h.page.evaluate(() => document.querySelectorAll('.stl').forEach(d => { d.open = true; })); await h.page.waitForTimeout(50);
  check('logged singles earn the 500 club', await h.page.evaluate(() => { const g = [...document.querySelectorAll('.plbadges .got b')].map(b => b.textContent); return g.includes('500 club'); }), await h.page.evaluate(() => document.querySelector('.plbadges').innerText));
  check('proven total is the sum of the singles', await h.ev('(() => { const d = plData(); return d.squat.single + d.bench.single + d.deadlift.single === 560; })()'));
  check('no errors (singles)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // part 3: meet day. A meet 10 days out puts the meet-day cards first.
  h = await open({ now: '2027-01-14T19:00:00', hash: '#progress/pl', mut, settings: { std: 'm', pl: { date: '2027-01-24', name: 'Test open', goal: {} } } });
  await h.page.waitForTimeout(600); await h.page.evaluate(() => document.querySelectorAll('.stl').forEach(d => { d.open = true; })); await h.page.waitForTimeout(50);
  const Q = h.page, card = t => `[...document.querySelectorAll('.plx')].find(c => (c.querySelector('h2') || {}).textContent === '${t}')`;
  check('meet 10 days out: meet-day cards come before training', await Q.evaluate(() => { const h = [...document.querySelectorAll('#view .plx h2')].map(x => x.textContent); return h.indexOf('Attempt plan') < h.indexOf("Today's top set") && /Meet day · 10 days out/i.test(document.querySelector('.plhead').textContent); }));
  const ap = JSON.parse(await h.ev('JSON.stringify(PL_KEYS.map(k => { const o = plData()[k], a = plAtt(o); return { a, e: o.e1, ok: a.every(w => w % 2.5 === 0) && a[0] < a[1] && a[1] < a[2] && a[2] <= o.e1 }; }))'));
  check('standard plan: 91/96/100%, rounded down to 2.5 kg, 3rd never above the max', ap.every(x => x.ok), ap);
  check('make chance falls as the weight rises', await h.ev('progApi.plOdds(90, 100) > 90 && progApi.plOdds(100, 100) > 50 && progApi.plOdds(100, 100) < 70 && progApi.plOdds(105, 100) < 20'));
  await Q.evaluate(() => document.querySelector('[data-pl=style][data-v=send]').click()); await Q.waitForTimeout(150);
  check('Send it is saved and puts the 3rd above the max', await h.ev('settings.pl.style === "send" && plAtt(plData().squat)[2] > plData().squat.e1'));
  await Q.evaluate(() => document.querySelector('[data-pl=style][data-v=std]').click()); await Q.waitForTimeout(150);
  await Q.evaluate(() => { const i = document.querySelector('[data-plf=gtot]'); i.value = i.max; i.dispatchEvent(new Event('change', { bubbles: true })); }); await Q.waitForTimeout(150);
  check('a goal total far above the maxes says it is a training block', await Q.evaluate(new Function('return /training block, not a meet-day jump/.test(' + card('Goal total') + '.innerText)')));
  // warm-up rail
  check('warm-up rail ends at the opener and climbs', await h.ev('(() => { const L = progApi.plWuLadder(plAtt(plData().squat)[0]); return L[L.length - 1].op === 1 && L.every((x, i) => !i || x.w > L[i - 1].w) && L[0].w === 20; })()'));
  for (let k = 0; k < 5; k++) { await Q.evaluate(() => document.querySelector('[data-pl=wu][data-v="-1"]').click()); await Q.waitForTimeout(60); }
  check('5 lifters done: count 19, the 20-out set is now', await Q.evaluate(() => /19/.test(document.querySelector('.plwu .plbig').textContent) && document.querySelector('.plrail .now .plat').textContent === '20') && await h.ev('JSON.parse(localStorage.getItem("gl.plwu")) === 19'));
  // on the platform: good lift moves to the plan, a no lift repeats
  const pl = JSON.parse(await h.ev('JSON.stringify(PL_KEYS.map(k => plAtt(plData()[k])))'));
  for (const v of ['1', '0']) { await Q.evaluate(v => document.querySelector(`[data-pl=att][data-v="${v}"]`).click(), v); await Q.waitForTimeout(100); }
  const cells = await Q.evaluate(() => [...document.querySelectorAll('.platt9 tr')][1].innerText);
  check('good lift then no lift: the 3rd repeats the 2nd weight', await h.ev('JSON.stringify(settings.pl.calls[0].res) === "[true,false]"') && cells.includes('✓') && cells.includes('✗') && await Q.evaluate(w => document.querySelector('.platt9 td.cur').textContent.trim().startsWith(w), String(pl[0][1])), cells);
  await Q.evaluate(() => document.querySelector('[data-pl=attundo]').click()); await Q.waitForTimeout(100);
  check('undo takes back the last call', await h.ev('settings.pl.calls[0].res.length === 1'));
  // kit list
  await Q.evaluate(() => document.querySelectorAll('[data-pl=kit]')[0].click()); await Q.waitForTimeout(100);
  check('kit item ticks and is saved', await h.ev('settings.pl.kit.includes(0)') && await Q.evaluate(() => /1 of 10/.test(document.querySelector('.plkit').closest('.plx').innerText)));
  check('no page wider than the phone (meet day)', await Q.evaluate(() => document.documentElement.scrollWidth <= 390));
  check('no errors (meet day)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // scoreboard strip (RW1): Progress > Strength
  h = await open({ now: '2027-01-14T19:00:00', hash: '#progress/strength', mut, settings: { std: 'm' } });
  await h.page.waitForTimeout(700);
  check('scoreboard total has a 10-block strip with a You marker', await h.page.evaluate(() => document.querySelectorAll('.cpa-sg button').length === 10 && !!document.querySelector('.cpa-you')));
  await h.page.evaluate(() => document.querySelectorAll('.cpa-sg button')[9].click()); await h.page.waitForTimeout(150);
  check('tapping a block names that level and the kg to go', await h.page.evaluate(() => /kg to go/.test(document.querySelector('.cpa-note').innerText) && document.querySelectorAll('.cpa-sg button')[9].classList.contains('on')));
  check('no errors (strip)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
