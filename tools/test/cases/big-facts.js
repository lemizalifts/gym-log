const { open, check } = require('../lib.js');
// Post-session facts (1.77.0): true numbers, few big things, variety across a block
(async () => {
  const h = await open({ hash: '#train' }); await h.ev('loadFacts()');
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
  check('milestone passed shows first', /^Your all-time total is now [\d.,]+ tonnes\. Today it passed/.test(r.out[2][0]), r.out[2][0]);
  check('US user: no UK-only things or pounds', !r.usUK); check('UK user: UK things can show', r.gbUK);
  check('no "as strong as an animal" facts (Kyle 15 Dec)', !r.scaled);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
// end to end: log a set, open the nutshell sheet, the lines show and reopening gives the same lines
(async () => {
  const { logSet } = require('../lib.js');
  const h = await open({ hash: '#train' }); await h.ev('loadFacts()');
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
// Kyle 21 Dec: every line says if it means today, this week or all-time; "almost" goes before "the weight of"; no average-rep, blink, pace or height lines
(async () => {
  const h = await open({ hash: '#train' }); await h.ev('loadFacts()');
  const t = await h.ev(`(() => { const mkR = s => { let x = s; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }; const out = [];
    for (let s = 0; s < 60; s++) factLines({ bw: 77, ton: 33000 + s * 700, reps: 222, top: { x: { n: "Leg press" }, w: 200 + s, r: 10 }, bigSet: { x: { n: "Leg press" }, w: 200, r: 10, v: 2000 }, bigLift: { x: { n: "Leg press" }, v: 8000, sets: 4, reps: 40 }, prs: [{ n: "Squat" }], fail: { x: { n: "Curl" }, w: 20, r: 12 }, parts: 1, sets: 20, rirN: 20, near: 13, tops: { "Leg press": { x: { n: "Leg press" }, w: 200 } } },
      { life: 33000 * (s + 2), wk: 33000 * 2.5, steps: 8000, stepsLife: 9e5, rg: s % 2 ? "gb" : "us", mins: 68, prevMins: 74, n: 9, prev: { ton: 30900, reps: 208, tops: { "Leg press": { w: 190 } } } }, x => x.n, mkR(s + 3), { blk: new Set(), wk: new Set() }, "z" + s).forEach(c => out.push(c.t));
    return out; })()`);
  const scope = /today|this week|all-time|since you started/i;
  check('every line says today, this week or all-time', t.every(l => scope.test(l)), t.filter(l => !scope.test(l)).slice(0, 3));
  check('no "the weight of almost" or "the weight of more than"', !t.some(l => /weight of (almost|more than)/.test(l)), t.filter(l => /weight of (almost|more than)/.test(l)).slice(0, 2));
  const kinds = ['same session last week', 'which is about one set every', 'more than in the same session last week', 'reps or fewer from failure', 'session since you started'];
  check('session-detail lines show up (last week, time, top weight, effort, count)', kinds.every(k => t.some(l => l.includes(k))), kinds.filter(k => !t.some(l => l.includes(k))));
  console.log(t.filter(l => kinds.some(k => l.includes(k))).filter((l, i, a) => a.indexOf(l) === i).slice(0, 8).join('\n'));
  check('no average-rep, blink, pace or height lines', !t.some(l => /averaged|blinks|a minute|lift your body/.test(l)));
  check('no errors (scope)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
// Kyle 21 Dec: a year of sessions (312) with the same weights every time shows no line twice and always 3+ lines
(async () => {
  const h = await open({ hash: '#train' }); await h.ev('loadFacts()');
  const r = await h.ev(`(() => { const mkR = s => { let x = s; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); };
    const pairs = new Set(), texts = new Set(), hist = []; let rep = 0, short = 0;
    for (let s = 0; s < 312; s++) { const seen = { blk: new Set(hist.filter(h => h[1] > s - 24).map(h => h[0])), wk: new Set(hist.filter(h => h[1] > s - 6).map(h => h[0])), pairs, texts };
      const f = { bw: 80, ton: 33000, reps: 150, sets: 18, rirN: 0, near: 0, tops: {}, top: { x: { n: "Squat" }, w: 200, r: 8 }, bigSet: { x: { n: "Squat" }, w: 200, r: 8, v: 1600 }, bigLift: { x: { n: "Squat" }, v: 4800, sets: 3, reps: 24 }, prs: [], parts: 0 };
      const ls = factLines(f, { life: 33000 * (s + 1), wk: 33000 * ((s % 6) + 1), steps: 0, stepsLife: 0, rg: "gb", n: s + 1 }, x => x.n, mkR(s + 7), seen, "y" + s);
      if (ls.length < 3) short++;
      for (const c of ls) { if (texts.has(c.t)) rep++; texts.add(c.t); if (c.pair) pairs.add(c.pair); c.th.forEach(t => hist.push([t, s])); } }
    return { rep, short }; })()`);
  check('312 sessions at the same weights: no line shown twice', r.rep === 0, r.rep);
  check('312 sessions at the same weights: always 3 or more lines', r.short === 0, r.short);
  check('no errors (a year)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
// review of PR 344: editing a set after the session rebuilds the lines; the session's own lines are not blocked by the no-repeat list
(async () => {
  const { logSet } = require('../lib.js');
  const h = await open({ hash: '#train' }); await h.ev('loadFacts()');
  await h.ev('curEx = 0; render()'); await h.page.waitForTimeout(200);
  const i = await h.ev('rows.indexOf(dayRows(week, day)[0])');
  await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(400);
  const a = await h.ev('equivalents(dayRows(week, day), "s|" + sessKey())');
  // force a rebuild with the same sets (as after an edit that changes nothing shown): the same lines must come back
  const b = await h.ev('(() => { const m = ls.get("gl.eq4.map", {}); m["s|" + sessKey() + "~"] = "edited"; ls.set("gl.eq4.map", m); return equivalents(dayRows(week, day), "s|" + sessKey()); })()');
  // comparison picks may change (pairs seen), but a line with one fixed text (next milestone) must not be blocked by its own session
  const fixed = a.filter(t => !/weight of/.test(t));
  check('a rebuild keeps the session\'s fixed lines and its line count', fixed.length > 0 && fixed.every(t => b.includes(t)) && b.length === a.length, { a, b });
  check('no errors (rebuild)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
// Kyle 21 Dec: facts from the log itself. Five weeks of sets, loads up 5 kg a week; week 5 day 1 is the 25th session
(async () => {
  const h = await open({ hash: '#train' }); await h.ev('loadFacts()');
  const r = await h.ev(`(() => { for (const y of rows) if (y.week >= 1 && y.week <= 5) y.s.forEach((z, i) => { z.reps = "8"; z.rir = "2"; z.load = String(40 + y.week * 5); });
    const rs = dayRows(5, "D1"), L = Object.assign(lifeFacts(rs), { rg: "gb" }), f = sessionFacts(rs), one = fam => (factLines(f, Object.assign({}, L, { only: [fam] }), x => x.plain, () => 0.3, { blk: new Set(), wk: new Set() }, "z")[0] || {}).t || "";
    return { L: { n: L.n, streak: L.streak, ago: !!L.ago, e1: !!L.e1 }, mile: one("mile"), ago: one("ago"), streak: one("streak"), e1: one("e1"), reps: one("lifeReps") }; })()`);
  console.log(Object.values(r).slice(1).join('\n'));
  check('25th session is a milestone line', /^Today was your 25th session since you started\.$/.test(r.mile), r.mile);
  check('four weeks ago: 45 kg then, 65 kg today', /was 45 kg\. Today it was 65 kg\.$/.test(r.ago), r.ago);
  check('5 weeks in a row with every planned session', /for 5 weeks in a row/.test(r.streak), r.streak);
  check('estimated max line on a compound lift', /^Your estimated one-rep max on .* today, up from \d+ kg in your first session of it\./.test(r.e1), r.e1);
  check('all-time reps line', /you have done [\d,]+ reps since you started/.test(r.reps), r.reps);
  check('no errors (log facts)', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
