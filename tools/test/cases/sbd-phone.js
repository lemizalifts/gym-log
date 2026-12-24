// US19 (Kyle 24 Dec): Progress > SBD on the phone is three lifts side by side and one line per card; the PC keeps its cards.
const { open, check } = require('../lib.js');
const fill = (v, plain, load, sets) => { while (v.length < 47) v.push(''); v[2] = v[26] = plain; v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const mut = only => D => { [['D1', 'Squat', 142.5], ['D2', 'Competition bench press', 90], ['D3', 'Deadlift', 175]].slice(0, only).forEach(([d, n, w0]) => { for (let w = 1; w <= 8; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) fill(r, n, w <= 4 ? String(w0 + 2.5 * w) : '', w <= 4 ? [['3', '2']] : []); } }); };
(async () => { let h = await open({ now: '2027-01-13T09:00:00', hash: '#progress/pl', token: true, mut: mut(3), settings: { std: 'm' } }), P = h.page;
  await P.setViewportSize({ width: 390, height: 844 }); await P.waitForTimeout(900);
  const heads = () => P.evaluate(() => [...document.querySelectorAll('#view h2')].map(e => e.textContent).filter(t => t !== 'Find a meet').sort());
  const row = n => P.evaluate(n => { const r = [...document.querySelectorAll('.pltri tr')].find(r => r.cells[0].textContent.startsWith(n)); return [...r.cells].slice(1).map(c => c.textContent); }, n);
  const best = await h.ev('["squat", "bench", "deadlift"].map(k => plKg(plData()[k].e1))');
  check('Best now is the same number as the scoreboard', (await row('Best now')).join() === best.join(), [await row('Best now'), best]);
  const wk = await h.ev('["squat", "bench", "deadlift"].map(k => { const w = plThisWk(plData()[k], 12); return plKg(w.kg) + " × " + w.reps; })');
  check('Top set this week follows the blocks', (await row('Top set')).every((t, i) => t.startsWith(wk[i])), [await row('Top set'), wk]);
  check('Next day comes from the plan', (await row('Next day')).every(t => t !== '–'), await row('Next day'));
  check('every card below is a line with an answer', await P.evaluate(() => { const L = [...document.querySelectorAll('#view .stl summary span')]; return L.length >= 13 && L.every(e => e.textContent.trim()); }), await P.evaluate(() => [...document.querySelectorAll('#view .stl summary')].map(e => e.innerText)));
  const t1 = await P.evaluate(() => document.querySelector('.plroad h2').textContent);
  await P.click('.pltri tr:nth-child(2) td:nth-child(4)'); await P.waitForTimeout(250);
  check('a tap on a column picks that lift for the page', await P.evaluate(t1 => document.querySelector('.plroad h2').textContent !== t1 && document.querySelector('.pltri th.on').textContent === 'Deadlift', t1));
  await P.click('[data-plo="Today\'s top set"] summary'); await P.click('[data-pl=reps][data-v="5"]'); await P.waitForTimeout(250);
  check('an opened line stays open after a choice in it', await P.evaluate(() => document.querySelector('[data-plo="Today\'s top set"]').open && /× 5/.test(document.querySelector('[data-plo="Today\'s top set"] summary').textContent)));
  await P.click('[data-plo="Today\'s top set"] summary'); await P.waitForTimeout(100); await h.ev('(render(), 1)');
  check('a closed line stays closed', await P.evaluate(() => !document.querySelector('[data-plo="Today\'s top set"]').open));
  const phone = await heads();
  for (const w of [320, 390]) { await P.setViewportSize({ width: w, height: 700 }); await P.waitForTimeout(250); check(w + ' px: nothing too wide or cut', await P.evaluate(() => document.documentElement.scrollWidth <= innerWidth && ![...document.querySelectorAll('.pltri td,.pltri th')].some(e => e.scrollWidth > e.clientWidth + 1))); }
  await P.setViewportSize({ width: 1440, height: 900 }); await P.waitForTimeout(700);
  const pc = await heads(); check('PC: cards as before, same headings', pc.join() === phone.join() && !(await P.evaluate(() => document.querySelector('.pltri,.stl'))), { pc, phone });
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: '2027-01-13T09:00:00', hash: '#progress/pl', token: true, mut: mut(1), settings: { std: 'm', dob: '2011-01-01' } }); await h.page.waitForTimeout(900);
  const o = await h.page.evaluate(() => ({ dash: document.querySelector('.pltri tr:nth-child(2) td:nth-child(3)').textContent, form: document.querySelectorAll('[data-plf^="start:"]').length, bw: /body weight|Milestone/.test(document.querySelector('.pltri').textContent) }));
  check('one lift, age 15: dashes for the other two, no best to type, no body weight or milestone row', o.dash === '–' && o.form === 0 && !o.bw, o); check('no errors (one lift)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); })();
