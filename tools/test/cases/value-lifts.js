/* GC14 (1.144.0): best value lifts per muscle, after 6 sessions of a lift. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2027-01-20T09:00:00', hash: '#progress/strength' });
  // give two chest lifts 6 sessions each: one rising fast, one flat
  await h.ev(`(() => { const mk = (name, base, step) => { for (let k = 0; k < 6; k++) rows.push({ plain: name, week: 1 + k, day: "D2", r: 9000 + rows.length, sets: 3, reps: "8-12", rir: "1-2", load: String(base + step * k), hard: "3", flag: "", notes: "", last: "", vr: "", s: [0, 1, 2].map(() => ({ reps: "10", rir: "1", load: String(base + step * k), part: "", split: "", side: "", v: "" })) }); };
    mk("Converging chest press machine", 60, 5); mk("Pec deck", 50, 0); render(); })()`); await h.page.waitForTimeout(400);
  const L = JSON.parse(await h.ev('JSON.stringify(valueList().filter(o => ["Converging chest press machine", "Pec deck"].includes(o.x.plain)).map(o => [o.x.plain, o.n, Math.round(o.per10 * 1000) / 10]))'));
  check('both lifts with 6 sessions qualify', L.length === 2, L);
  check('the rising lift ranks above the flat one', L.find(o => o[0].startsWith('Converging'))[2] > L.find(o => o[0] === 'Pec deck')[2], L);
  check('gain per 10 hard sets is right (60 -> 85 kg over 18 hard sets = +23.1%)', L.find(o => o[0].startsWith('Converging'))[2] === 23.1, L);
  await h.ev('render()'); await h.page.waitForTimeout(300);
  check('Progress > Strength shows the card', await h.page.evaluate(() => /Best value lifts/i.test(document.querySelector('.valcard')?.innerText || '')), await h.ev('route + "/" + subRoute'));
  check('a lift with 5 sessions is left out', await h.ev('(() => { rows.filter(y => y.plain === "Pec deck").slice(-1)[0].s.forEach(z => z.reps = ""); return !valueList().some(o => o.x.plain === "Pec deck"); })()'));
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
