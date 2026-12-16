const { open, check } = require('../lib.js');
// Post-session facts (1.77.0): true numbers, few big things, variety across a block
(async () => {
  const h = await open({ hash: '#train' });
  const r = await h.ev(`(() => {
    const mkR = s => { let x = s; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); };
    const nm = x => x.n, none = { blk: new Set(), wk: new Set() };
    const cases = [
      [{ bw: 80, ton: 9400, reps: 142, top: { x: { n: "Leg press" }, w: 280, r: 8 }, prs: [], parts: 0 }, { life: 9400, steps: 8400, stepsLife: 8400 }],
      [{ bw: 60, ton: 2100, reps: 60, top: { x: { n: "Goblet squat" }, w: 24, r: 10 }, prs: [], parts: 0 }, { life: 30000, steps: 0, stepsLife: 0 }],
      [{ bw: 95, ton: 18000, reps: 180, top: { x: { n: "Deadlift" }, w: 220, r: 3 }, prs: [{ n: "Deadlift" }], fail: { x: { n: "Curl" }, w: 20, r: 12 }, parts: 2 }, { life: 230000, steps: 12000, stepsLife: 900000 }],
      [{ bw: 80, ton: 9400, reps: 142, top: { x: { n: "Leg press" }, w: 280, r: 8 }, prs: [], parts: 0 }, { life: 195000, steps: 3000, stepsLife: 14000000 }]];
    const out = cases.map(([f, L], i) => factLines(f, L, nm, mkR(i + 1), none, "k" + i));
    // a block: 24 sessions, count repeats of a theme
    const hist = []; let rep = 0, same = 0;
    for (let s = 0; s < 24; s++) { const seen = { blk: new Set(hist), wk: new Set() }, f = { bw: 80, ton: 8000 + s * 300, reps: 120 + s, top: { x: { n: "Squat" }, w: 120 + s * 2, r: 5 }, prs: [], parts: 0 };
      const ls = factLines(f, { life: 8000 * (s + 1), steps: 7000, stepsLife: 7000 * (s + 1) * 7 }, nm, mkR(s + 9), seen, "b" + s);
      const th = ls.flatMap(c => c.th); if (new Set(th).size < th.length) same++; th.forEach(t => { if (hist.includes(t)) rep++; hist.push(t); }); }
    // region: a US user never sees UK-only things; a UK user can
    const all = rg => { const t = []; for (let s = 0; s < 40; s++) factLines({ bw: 80, ton: 9000 + s * 900, reps: 150, top: { x: { n: "Squat" }, w: 150, r: 5 }, bigLift: { x: { n: "Squat" }, v: 3000 + s * 200, sets: 3, reps: 15 }, prs: [], parts: 0 }, { life: 12000 * (s + 1), steps: 6000 + s * 900, stepsLife: 9e4 * (s + 1), rg }, nm, mkR(s + 50), none, "r" + s).forEach(c => t.push(c.t)); return t.join(" "); };
    const us = all("us"), gb = all("gb");
    return { out: out.map(o => o.map(c => c.t)), rep, same, n: hist.length, usUK: /Big Ben|London|Loch Ness|Hadrian|Thames|Shard|£/.test(us), gbUK: /Big Ben|London|Loch Ness|Hadrian|Thames|Shard|£/.test(gb), scaled: /as strong|Pound for pound|Scale it down/.test(us + gb) };
  })()`);
  r.out.forEach((o, i) => { console.log('--- case ' + i); o.forEach(t => console.log('  ' + t)); });
  check('every case has 3-4 lines', r.out.every(o => o.length >= 3 && o.length <= 4), r.out.map(o => o.length));
  check('no theme twice in one session', r.same === 0, r.same);
  console.log('block of 24 sessions: ' + r.n + ' themes shown, ' + r.rep + ' repeats');
  check('counts never round up: 9.4 t is not "a city bus" (11 t)', !/^You moved 9.4 tonnes today\. That's (a|one) city bus/.test(r.out[0][0]), r.out[0][0]);
  check('milestone passed shows first', /^Milestone: /.test(r.out[2][0]), r.out[2][0]);
  check('US user: no UK-only things or pounds', !r.usUK); check('UK user: UK things can show', r.gbUK);
  check('no "as strong as an animal" facts (Kyle 15 Dec)', !r.scaled);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
// end to end: log a set, open the nutshell sheet, the lines show and reopening gives the same lines
(async () => {
  const { logSet } = require('../lib.js');
  const h = await open({ hash: '#train' });
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200);
  await logSet(h, await h.ev('rows.indexOf(dayRows(week, day)[0])'), 0, 8, 2, 100); await h.page.waitForTimeout(500);
  await h.ev('nutshell()'); await h.page.waitForTimeout(800);
  const a = await h.page.evaluate(() => [...document.querySelectorAll('#nutshell .eqs p')].map(p => p.innerText));
  await h.ev('nutshell()'); await h.page.waitForTimeout(300);
  const b = await h.page.evaluate(() => [...document.querySelectorAll('#nutshell .eqs p')].map(p => p.innerText));
  console.log(a.join('\n'));
  check('nutshell shows the new lines', a.length >= 2 && !/zebra|alpaca|as strong/i.test(a.join(' ')), a);
  check('reopening shows the same lines', JSON.stringify(a) === JSON.stringify(b));
  check('no errors (end to end)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
// pace: tonnage per minute from the session's real length (Feedback note 13 Dec: not only weight facts)
(async () => {
  const h = await open({ hash: '#train' });
  const t = await h.ev(`factLines({ bw: 80, ton: 12000, reps: 150, prs: [], parts: 0 }, { life: 12000, steps: 0, stepsLife: 0, mins: 60, only: ["pace"] }, x => x.n, () => 0.3, { blk: new Set(), wk: new Set() }, "p").map(c => c.t)`);
  console.log(t[0]); check('pace line: 12 t in 60 min = 200 kg a minute', t.length === 1 && /200 kg/.test(t[0]) && /60 minutes|60 seconds|today's 60/.test(t[0]), t);
  const n = await h.ev(`factLines({ bw: 80, ton: 12000, reps: 150, prs: [], parts: 0 }, { life: 12000, steps: 0, stepsLife: 0, mins: 0, only: ["pace"] }, x => x.n, () => 0.3, { blk: new Set(), wk: new Set() }, "p").length`);
  check('no session length: no pace line', n === 0, n); await h.browser.close();
})();
