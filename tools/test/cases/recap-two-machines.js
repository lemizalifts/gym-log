/* The recap compared the numbers of two machines as if both were kg: pin 10 and later 70 kg on another machine was a jump of
   600%, and a goal of 60 kg was done with 100 lb. One lift is now followed on one machine, and weights are compared in kg. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ now: '2027-01-25T09:00:00', hash: '#train', settings: { gyms: [] } }); await h.ev('recLoad().then(() => 1)');
  const put = (w, plain, vr, load, reps = 10) => h.ev(`(() => { const y = rows.find(y => y.week === ${w} && y.day === "D1" && !y._t); y._t = 1; y.plain = ${JSON.stringify(plain)}; y.vr = ${JSON.stringify(vr)}; y.load = "${load}"; y.s.forEach(z => { z.reps = z.rir = z.load = ""; }); y.s[0].reps = "${reps}"; y.s[0].rir = "2"; vrMemo = null; return 1; })()`);
  for (const [v, u] of [['Pin one', 'pin'], ['Pound one', 'lb']]) await h.ev(`(saveMach("Leg press" + VSEP + "${v}", { 9: "${u}" }), 1)`);
  for (const [w, l] of [[1, 10], [2, 10]]) await put(w, 'Leg press', 'Pin one', l); for (const [w, l] of [[3, 70], [5, 70], [6, 77]]) await put(w, 'Leg press', '', l);
  let j = (await h.ev(`recApi.jumps(recApi.stats(new Date(2026, 11, 1), new Date(2027, 2, 1))).map(j => [j.li.k, Math.round(j.p)])`));
  check('pin 10 and then 77 kg on another machine: the jump is 10%, not 600%', j.length === 1 && j[0][0] === 'Leg press' && j[0][1] === 10, j);
  for (const [w, l] of [[1, 100], [3, 100], [5, 150]]) await put(w, 'Leg press', 'Pound one', l);
  j = await h.ev(`recApi.jumps(recApi.stats(new Date(2026, 11, 1), new Date(2027, 2, 1))).map(j => [j.li.k, Math.round(j.p)])`);
  check('a lift with a jump on two machines is in the list once, with the larger jump', j.length === 1 && j[0][1] === 50, j);
  const goal = kg => h.ev(`recApi.gProg({ k: "lift", ex: "Leg press", kg: ${kg}, r: 1 }, 2026, recApi.stats(new Date(2026, 11, 1), new Date(2027, 2, 1)))`);
  let g = await goal(80); check('150 lb (68 kg) does not finish a goal of 80 kg, the best is the 77 kg set', !g.done && /77 kg × 10/.test(g.t) && Math.abs(g.p - 77 / 80) < .001, g);
  g = await goal(77); check('77 kg finishes a goal of 77 kg', g.done, g);
  await put(2, 'Dumbbell press', '', 40); await put(2, 'Leg extension', 'Stack', 200); await h.ev('(saveMach("Leg extension" + VSEP + "Stack", { 9: "lb" }), 1)');
  g = await h.ev(`recApi.gProg({ k: "lift", ex: "Dumbbell press", kg: 60, r: 1 }, 2026, recApi.stats(new Date(2026, 11, 1), new Date(2027, 2, 1)))`);
  check('two dumbbells of 40 kg do not finish a goal of 60 kg', !g.done, g);
  // machines that were never measured in kg: the higher number is still first, as before
  for (const w of [1, 2, 3, 5, 6]) await h.ev(`(rows.forEach(y => { if (y.week === ${w}) y.s.forEach(z => { z.reps = z.rir = z.load = ""; }); y._t = 0; }), 1)`);
  await h.ev(`(saveMach("Leg press" + VSEP + "Pin one", { 9: "pin" }), saveMach("Leg extension" + VSEP + "Pin two", { 9: "pin" }), 1)`);
  await put(2, 'Leg press', 'Pin one', 5, 12); await put(2, 'Leg extension', 'Pin two', 40, 6);
  const top = await h.ev(`(() => { const st = recApi.stats(new Date(2026, 11, 1), new Date(2027, 2, 1)); return st.L.sort((x, y) => y.e - x.e).map(l => l.k); })()`);
  check('two pin machines: pin 40 ranks above pin 5', top[0] === 'Leg extension' && top.length === 2, top);
  const five = await h.ev(`(() => { const t = recApi.stats(new Date(2026, 11, 1), new Date(2027, 2, 1)).S[0].d; return recApi.bestFive(new Date(t.getFullYear(), t.getMonth(), 1)).P.filter(p => /Heaviest set/.test(p.k)).map(p => p.big + " " + (p.u || "")); })()`);
  check('and it is the heaviest set of the month', five.length === 1 && /40/.test(five[0]), five);
  await put(3, 'Leg extension', 'Pin two', 12, 20);
  g = await h.ev(`recApi.gProg({ k: "lift", ex: "Leg extension", kg: 60, r: 1 }, 2026, recApi.stats(new Date(2026, 11, 1), new Date(2027, 2, 1)))`);
  check('the best set for a goal is pin 40, not the lighter set with more reps', !g.done && /40 × 6/.test(g.t), g);
  await h.ev(`(saveMach("Leg press" + VSEP + "Pin two", { 9: "pin" }), rows.filter(y => y._t && y.plain === "Leg extension").forEach(y => y.s.forEach(z => { z.reps = z.rir = ""; })), 1)`); await put(3, 'Leg press', 'Pin two', 12, 10);
  const press = await h.ev(`[2026, 2027].flatMap(Y => (recApi.yearPages(Y).P.find(p => p.id === "best") || { list: [] }).list.map(r => r.join(" ")))`);
  check('one lift on two pin machines: the best lift is the higher number', press.some(x => /pin 12 × 10/.test(x)), press);
  check('no page error', !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
