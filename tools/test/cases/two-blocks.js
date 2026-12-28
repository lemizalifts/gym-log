// One person, two training blocks. What must stay right after "Start the next block": each repair adds its check here
const { open, check, until, rested } = require("../lib.js");
(async () => {
  const profile = { nutri: "auto", height: "180", dob: "1990-01-01", sex: "m", goals: ["fatloss"], weight: 100 };
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true, settings: profile,
    mut: D => { D.targets.find(v => String(v[0]).trim() === "Start bodyweight")[1] = "100"; D.daily.forEach((v, i) => { while (v.length < 9) v.push(""); if (i < 7) v[8] = "85"; }); } });
  await rested(h);
  const read = () => h.ev("[bwNow(), bwAt(dailyIndexFor(today0())), (nutriPlan() || {}).kcal]"), before = await read();
  check("block 1: the body weight is the logged 85 kg, not the 100 kg of the start", before[0] === 85 && before[2] > 1500, before);
  await h.ev("location.hash = '#plan/build', 1"); await h.page.waitForTimeout(800);
  const p = { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [0, 1, 2].map(s => ({ name: "Day " + (s + 1), ex: ["Zercher squat", "Kroc row"].map(x => ({ name: x + (s ? " " + "BC"[s - 1] : ""), sets: 3, reps: "8-12", rir: "1-2" })) })) })) };
  await h.plan(`(async p => { nb.st = ""; await nbReady(planClean(p), (await nbMeta()).last); nb.date = "2026-12-21"; await nbGo(); return 1; })(${JSON.stringify(p)})`);
  check("the new block starts", await until(h, "nb.st === 'done' && !saving.size && !queue.length", 60000)); await h.ev("refresh(true).then(() => 1)"); await until(h, "!!hrows", 5000);
  const after = await read();
  check("block 2, no weight logged yet: weight and calories stay", after + "" === before + "", [before, after]);
  await h.ev("(setTodayWeight(83), 1)"); await until(h, "!saving.size && !queue.length", 15000);
  check("the first weight of block 2 counts", await h.ev("bwNow()") === 83, await h.ev("bwNow()"));
  await h.ev(`(() => { const i = dailyIndexFor(today0()); setTodayWeight(185); D.daily[i][8] = ""; return 1; })()`);
  check("a wrong weight that is cleared again leaves nothing behind", await h.ev("bwNow()") === 85, await h.ev("bwNow()"));
  const typed = await h.ev(`(() => { const t = D.targets.find(v => String(v[0]).trim() === "Start bodyweight"), w = t[1]; t[1] = "78"; const n = bwNow(); t[1] = w; return [n, bwNow()]; })()`);
  check("a Start bodyweight typed in the sheet after the new block counts", typed + "" === "78,85", typed);
  // the new block starts next Monday: a weight of today has no row in the Daily tab yet
  const early = await h.ev(`(() => { const st = start, d = D.daily, r = [], lb = JSON.stringify(settings.lastBlock); start = addD(today0(), 7); D.daily = []; setTodayWeight(80); r.push(dailyIndexFor(today0()) < 0, bwNow(), JSON.stringify(settings.lastBlock) === lb); start = st; D.daily = d; return r; })()`);
  check("a weight entered before the new block starts counts", early[0] && early[1] === 80, early); check("and leaves the record of the last block alone, which another phone can have newer", early[2]);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
