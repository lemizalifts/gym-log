/* The meet plan moves through its weeks. It was made new each day with this week as its first week, so it stayed on volume until
   3 weeks out and then jumped to 95% singles, also in meet week. A goal over the max put that goal on the bar.
   What each week may ask for: Rulebook P8 (deload), P11 (hold, age), P12 (after a break), P15 (peak plan). */
const { open, check } = require("../lib.js");
const NOW = "2026-12-22T16:00:00", LS = { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.privacySeen": "2099-01-01" };
const SET = x => Object.assign({ styles: ["pump"], exp: "3plus", gymSkip: "2099-01-01", pl: { date: "", name: "", goal: {}, start: { squat: 170, bench: 150, deadlift: 240 } } }, x);
const STR = { styles: ["power"], goals: ["muscle"], trMode: "str" };
const row = (d, m, ...s) => [d, "Bench press", "yes", String(m), "", "", "", ...s.map(String)];
const WK = `(date => { settings.pl.date = date; const m = plMeet(), w = plThisWk(sbdNow().bench, m ? Math.min(24, m.weeks) : 12); return [w.b, w.kg, w.reps, w.sets]; })`;
const inDays = n => `isoDay(addD(today0(), ${n}))`;
(async () => {
  const go = async (x, now = NOW, mut) => { const h = await open({ now, hash: "#progress/pl", vp: [1280, 900], ls: LS, settings: SET(x), mut }); await h.page.waitForTimeout(900); return h; };
  const end = async h => { check("no page errors", !h.errs.length, h.errs); await h.browser.close(); };
  for (const [n, x] of [["SBD page", {}], ["Strength", STR]]) {
    const h = await go(x), at = d => h.ev(`${WK}(${inDays(d)})`), W = []; for (let k = 12; k > 0; k--) W.push(await at(k * 7));
    check(`${n}: 12 weeks to a meet run volume, strength, peaking, taper`, W.map(w => w[0]).join() === "vol,vol,vol,vol,str,str,str,str,peak,peak,peak,tap", W.map(w => w.join(" ")));
    check(`${n}: each week is heavier up to 95% two weeks out, by 5% of the max at most, then the opener`, W.slice(1, 11).every((w, i) => w[1] >= W[i][1] && w[1] - W[i][1] <= 7.5) && W[10][1] === 142.5 && W[11].slice(1).join() === "137.5,1,1", W.map(w => w[1]));
    const far = []; for (let k = 24; k > 12; k--) far.push((await at(k * 7))[1]);
    check(`${n}: more than 12 weeks out, volume in rounds of 4 weeks`, far.join() === "105,110,112.5,117.5,105,110,112.5,117.5,105,110,112.5,117.5", far);
    check(`${n}: a changed date takes the week of the new date`, (await at(21))[0] === "peak" && (await at(70))[0] === "vol" && (await at(50)).join() === W[4].join());
    check(`${n}: a meet today or tomorrow is meet week, and a past or empty date has no meet week`, (await at(0))[0] === "tap" && (await at(1))[0] === "tap" && await h.ev(`(settings.pl.date = ${inDays(-1)}, plMeet() === null)`) && (await h.ev(`${WK}("")`))[0] === (n === "Strength" ? "wave" : "vol"));
    const same = await h.ev(`(() => { const o = sbdNow().bench, s = n => plPeak(o, n).W.map(w => w.b + w.reps + w.sets).join(); for (let n = 24; n > 1; n--) if (s(n).split(",").slice(1).join() !== s(n - 1)) return n; return 0; })()`);
    check(`${n}: next week on the road today is this week a week later`, same === 0, same);
    const goal = []; for (let k = 12; k > 0; k--) { await h.ev("(settings.pl.goal = { bench: 170 }, 1)"); goal.push((await at(k * 7))[1]); }
    check(`${n}: a goal of 170 at a max of 150 changes no load of this week`, goal.join() === W.map(w => w[1]).join(), goal);
    await h.ev(`(settings.pl.goal = {}, settings.hold = isoDay(today0()), 1)`); check(`${n}: Hold progress keeps the peak at 80%`, (await at(14))[1] === 120, await at(14));
    await h.ev("(settings.hold = '', settings.deloadW = [0, 1, 2, 3, 4], 1)"); check(`${n}: a deload week keeps it at 80% with half the sets`, (await at(14)).join() === "peak,120,1,1", await at(14));
    await end(h);
  }
  // a real week later on the same phone data: the clock moves, not the date
  const seen = []; for (const now of ["2026-12-22", "2026-12-29", "2027-01-05"]) { const h = await go({ pl: Object.assign(SET().pl, { date: "2027-01-16" }) }, now + "T16:00:00"); seen.push(await h.page.evaluate(() => document.querySelector(".plhome .plnow").innerText.replace(/\s+/g, " "))); await end(h); }
  check("the page moves on with the clock: 88%, 92%, 95%", /Peaking Bench 132\.5 × 1/i.test(seen[0]) && /Peaking Bench 137\.5 × 1/i.test(seen[1]) && /Peaking Bench 142\.5 × 1/i.test(seen[2]), seen);
  // after a break: the last bench day is the only thing that changes. 142.5 is the full load
  const back = async (days, ...since) => { const h = await go(STR, "2027-03-23T16:00:00", D => { D.str = days.map(d => row(d, 150, 105, 5)); }), v = await h.ev(`${WK}("2027-04-03")`), t = await h.ev("strDay(plThisWk(sbdNow().bench, 2), 150, '').why"); await end(h); return [v[1], v[3], t]; };
  const b = { none: await back([]), d7: await back(["2027-03-16"]), d14: await back(["2027-03-09"]), d30: await back(["2027-02-21"]), d90: await back(["2026-12-23"]), wk1: await back(["2027-03-02", "2027-03-22"]), wk2: await back(["2027-02-13", "2027-03-15", "2027-03-22"]) };
  check("one missed week or no log: the plan as it is", b.none[0] === 142.5 && b.d7[0] === 142.5 && b.d7[1] === 2 && !b.d7[2], b);
  check("back after 14 days: 10% lighter and one set fewer, with the reason", b.d14[0] === 127.5 && b.d14[1] === 1 && /after your break/.test(b.d14[2]), b.d14);
  check("after 30 days 25% lighter, after 90 days half", b.d30[0] === 107.5 && b.d90[0] === 72.5, [b.d30, b.d90]);
  check("still lighter for the rest of the first week back, then 10% more a week", b.wk1[0] === 127.5 && b.wk2[0] === 117.5, [b.wk1, b.wk2]);
  // the muscle plan counts too: chest trained in the Log this week, no bench on Strength for a month
  const fill = (D, w) => { const r = D.log.find(r => r[0] === w && r[1] === "D2"); while (r.length < 47) r.push(""); r[26] = "Competition bench press"; r[7] = "100"; r[8] = "5"; r[9] = "2"; r[29] = "100"; };
  for (const [w, kg, n] of [["2", 112.5, "chest trained last week in the muscle plan: no cut"], ["1", 102.5, "chest last trained 2 weeks ago in the muscle plan: 10% lighter"]]) { const h = await go({}, "2026-12-29T16:00:00", D => fill(D, w)), v = await h.ev(`${WK}("2027-01-09")`); check(n, v[1] === kg, v); await end(h); }
  // under 18: no meet plan on any screen
  // which lifts count as training the muscle. Last bench 32 days ago, then another lift 4 days ago
  { const h = await go(STR, "2027-02-02T16:00:00", D => { D.str = [row("2027-01-01", 150, 105, 5)]; }), v = await h.ev(`${WK}("2027-02-13")`); check("32 days after the last bench: 25% lighter", v[1] === 107.5, v);
    // the lift itself 32 days ago, then one other lift each week
    const f = (key, first, names) => h.ev(`(() => { const old = rows, t = dailyIndexFor(today0()), y = (plain, d) => ({ plain, di: t - d, load: "100", s: [{ load: "100", reps: "5", rir: "2", v: "" }], week: 1, day: "D1" }); D.str = []; const o = ${JSON.stringify(names)}.map(n => { rows = [y("${first}", 32), ...[25, 18, 11, 4].map(d => y(n, d))]; return plBack("${key}"); }); rows = old; return o; })()`);
    const same = async (n, k, first, names, want) => { const r = await f(k, first, names); check(n, r.every(x => x === want), names.map((x, i) => x + " " + r[i])); };
    await same("rear delt and back lifts do not hide a break from the bench", "bench", "Bench press", ["Reverse cable fly", "Reverse pec deck", "Chest-supported T-bar row (wide)", "Chest supported row", "Reverse fly machine"], 0.75);
    await same("other presses for the chest are no break", "bench", "Bench press", ["Floor press", "Larsen press", "Spoto press", "Competition bench press", "Reverse-grip bench press", "Cable fly"], 1);
    await same("pulls and the sumo deadlift are no break from the deadlift", "deadlift", "Deadlift", ["Block pull", "Rack pull", "Sumo deadlift", "Romanian deadlift"], 1);
    await same("a row is a break from the deadlift", "deadlift", "Deadlift", ["Seated cable row", "Barbell row"], 0.75); await end(h); }
  // a miss and a break together: the lower of the two loads, not both cuts
  { const h = await go(STR, "2027-02-02T16:00:00", D => { D.str = [row("2027-01-19", 150, 127.5, 0)]; }), v = await h.ev(`${WK}("2027-02-13")`); check("a missed set, then 14 days off: one cut, not two", v[1] >= 120 && v[1] <= 127.5, v); await end(h); }
  // no meet date and no Strength: the 12-week plan keeps the loads it had
  { const h = await go({}), v = await h.ev(`[[187, 0], [250, 312]].map(([e1, g]) => { settings.pl.goal = g ? { bench: g } : {}; return plThisWk({ key: "bench", e1 }, 12).kg; })`); check("no meet date: the loads of the 12-week plan are as before", v.join() === "132.5,180", v); await end(h); }
  for (const x of [{}, STR]) { const h = await go(Object.assign({}, x, { age: 15, pl: Object.assign(SET().pl, { date: "2027-01-03" }) })), v = await h.ev(`(() => { const m = plMeet(), w = plThisWk(sbdNow().bench, 12); return [m, w.reps, w.kg]; })()`), t = await h.page.evaluate(() => document.querySelector("#view").innerText);
    check("age 15 with a saved date: no meet, no single, 70%", v[0] === null && v[1] >= 5 && v[2] === 105 && !/peaking|× 1\b/i.test(t), v); await end(h); }
})();
