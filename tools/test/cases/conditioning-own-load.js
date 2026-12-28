// Conditioning: a station load comes only from the person's own sets of that same lift (Rulebook P18; Training Types 3.3).
const { open, check } = require('../lib.js');
const HINT = 'a load you could lift 15 to 20 times';
const put = (d, plain, load, reps, v = "", week = 1) => `(() => { const y = rows.find(y => y.week === ${week} && y.day === "${d}" && !y._t); y._t = 1; y.plain = "${plain}"; y.vr = ""; y.load = "${load}"; y.s[0] = { reps: "${reps}", rir: "2", load: "${load}", split: "", part: "", side: "", v: "${v}" }; })()`;
const loads = `(() => { const o = {}; for (let w = 1; w < 14; w++) for (let n = 0; n < 4; n++) for (const s of ttApi.session(w, n).st) if (s.kg) o[s.n] = s.kg; return o; })()`;
const go = async (sets, eq, x = {}) => { const h = await open({ fast: true, now: '2026-12-29T09:00:00', hash: '#train', token: true, sheet: true, ...x, settings: { styles: ['grind'], ttGrind: { set: 1, start: '2026-11-19', eq, pull: '0', mins: 30 }, ...x.settings } });
  await h.ev('rows.forEach(y => { y.s = y.s.map(() => ({ reps: "", rir: "", load: "", split: "", part: "", side: "", v: "" })); })'); for (const s of sets) await h.ev(put('D1', ...s)); if (x.js) await h.ev(x.js); if (x.each) await h.ev(`D.mach = [["${x.each}", "1", "0", "", "", "", "", "", "uni"]]`); await h.ev('ttLoad().then(() => 1)'); const v = await h.ev(loads); const e = h.errs.slice(0, 1); await h.browser.close(); return { v, e }; };
(async () => {
  const heavy = [['Low-bar back squat', 160, 5], ['Deadlift', 200, 5], ['Barbell row', 120, 5], ['Barbell overhead press', 90, 5], ['Front squat', 130, 5]];
  let r = await go(heavy, ['db']);
  check('heavy barbell lifts give no number for a swing, goblet squat, dumbbell row, push press or thruster', Object.keys(r.v).length === 5 && Object.values(r.v).every(k => k === HINT) && !r.e.length, r);
  r = await go([['Romanian deadlift', 180, 5], ['Trap bar deadlift', 240, 5]], ['bb']);
  check('another deadlift gives no number for the barbell deadlift', r.v['Barbell deadlift'] === HINT, r);

  r = await go([['Kettlebell swing', 24, 12], ['Goblet squat', 30, 10], ...heavy], ['db']);
  const kg = n => +(/^([\d.]+) kg$/.exec(r.v[n]) || [])[1];
  check('own sets of the lift: 40 to 60% of its own estimated max, in kg', kg('Kettlebell swing') >= 12 && kg('Kettlebell swing') <= 22 && kg('Goblet squat') >= 14 && kg('Goblet squat') <= 26, r);
  r = await go([['Deadlift', 200, 5]], ['bb']);
  check('the barbell deadlift itself still gives its own load', /^10\d(\.5)? kg$/.test(r.v['Barbell deadlift']), r);

  r = await go([['One-arm DB row (bench-supported)', 30, 10]], ['db'], { each: 'One-arm DB row (bench-supported)' });
  check('a lift logged one hand at a time gives the load for one hand', kg('Dumbbell row') >= 14 && kg('Dumbbell row') <= 26, r);
  r = await go([['Goblet squat', 27.22, 10]], ['db'], { settings: { units: { w: 'lb' } } });
  check('a person who picked pounds reads pounds', /^(3[0-9]|4[0-5]) lb$/.test(r.v['Goblet squat']), r);

  const DL = 'Barbell deadlift', num = v => +(/^([\d.]+) kg$/.exec(v) || [])[1];
  for (const v of ['rackpull', 'block']) { r = await go([['Deadlift', 160, 5], ['Deadlift', 230, 5, v]], ['bb']); check(`a ${v} set does not raise the deadlift load`, num(r.v[DL]) > 70 && num(r.v[DL]) < 95, r); }
  r = await go([['Goblet squat', 30, 10], ['Goblet squat', 300, 10, '', 2]], ['db']);
  check('a typing slip (300 for 30) does not set the load', kg('Goblet squat') <= 24, r);
  for (const [n, a, b] of [['newest', 30, 300], ['older', 300, 30]]) { r = await go([['Goblet squat', a, 10], ['Goblet squat', b, 10, '', 2]], ['db'], { js: 'rows.filter(y => y._t).forEach(y => { y.s[1] = { ...y.s[0] }; y.s[2] = { ...y.s[0] }; })' });
    check(`the slip in all 3 sets of the ${n} session does not set the load`, kg('Goblet squat') <= 24, r); }
  r = await go([['Deadlift', 160, 5], ['Deadlift', 230, 5, '', 2]], ['bb'], { js: 'rows.filter(y => y._t)[1].ex = "rack pull"' });
  check('a session marked "rack pull" does not raise the deadlift load', num(r.v[DL]) > 70 && num(r.v[DL]) < 95, r);
  r = await go([['Deadlift', 250, 5], ['Deadlift', 110, 5, '', 2], ['Deadlift', 112.5, 5, '', 3]], ['bb']);
  check('the last 2 sessions set the load, not an old best', num(r.v[DL]) < 65, r);
  r = await go([['Double kettlebell swing', 48, 10], ['Chest-supported DB row', 40, 10], ['DB upright row', 30, 10], ['Heel-elevated goblet squat', 40, 10]], ['db']);
  check('a near relative with its own name gives no number', Object.values(r.v).every(k => k === HINT), r);
})();
