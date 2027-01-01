// Train > Strength, "Change max": a lower max that the person types is used, also with heavier sets from before it.
const { open, check, pass } = require("../lib.js");
const row = (d, l, m, ...s) => [d, l, "", String(m), "", "", "", ...s.map(String)];
(async () => {
  const h = await open({ fast: true, now: "2026-12-22T16:00:00", hash: "#train", ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.privacySeen": "2099-01-01" }, settings: { styles: ["power"], goals: ["muscle"], exp: "3plus", trMode: "str", gymSkip: "2099-01-01", str: { today: { d: "2026-12-22", l: ["Paused squat"] }, max: { "Paused squat": 125 } } }, mut: D => { D.str = [row("2026-08-20", "Paused squat", 125, 120, 3)]; } });
  await pass(h, 900);
  const max = async () => +((await h.page.evaluate(() => document.querySelector(".st-c").innerText)).match(/Max ([\d.]+)/) || [])[1], top = () => h.page.inputValue('[data-k="0"] [data-f=kg]');
  const day = async d => { await h.page.clock.setFixedTime(new Date(d + "T16:00:00")); await h.ev(`(settings.str.today = { d: "${d}", l: ["Paused squat"] }, render(), 1)`); await pass(h, 300); };
  check("CONTROL before the change: the max from the old set", await max() > 125, await max());
  await h.page.click("[data-st=maxopen]"); await h.page.fill("#stMax", "110"); await h.page.click("[data-st=max]"); await pass(h, 200);
  check("a typed max of 110 is used, not 120 x 3 from August", await max() === 110 && +await top() < 100, [await max(), await top()]);
  await day("2026-12-29"); check("a week later it is still 110", await max() === 110, await max());
  await h.ev(`(D.str.push(${JSON.stringify(row("2026-12-26", "Paused squat", 110, 112.5, 2))}), render(), 1)`); await pass(h, 200);
  check("a better set after the change raises it", await max() > 112.5 && await max() < 125, await max());
  await h.ev(`(delete settings.str.maxAt, render(), 1)`); await pass(h, 200);
  check("CONTROL a max typed before this version keeps the old rule", await max() > 125, await max());
  // the same day: a set from before the typing does not come back a week later, a better one after it counts
  const typed = async kg => { await h.page.click("[data-st=maxopen]"); await h.page.fill("#stMax", kg); await h.page.click("[data-st=max]"); await pass(h, 200); };
  await day("2026-12-30"); await h.ev(`(D.str = [${JSON.stringify(row("2026-12-30", "Paused squat", "", 120, 3))}], render(), 1)`); await pass(h, 200); await typed("110");
  await day("2027-01-06"); check("a set from before the typing, on the same day, does not raise it", await max() === 110, await max());
  await h.ev(`(D.str[0][9] = "130", D.str[0][10] = "3", render(), 1)`); await pass(h, 200); check("a better set later that day raises it", await max() > 130, await max());
  // Snatch also reads the plan's own log
  const snatch = async (d, kg, reps) => { await h.page.clock.setFixedTime(new Date(d + "T16:00:00")); await h.ev(`(() => { const y = rows.find(y => isoDay(dateForIndex(dIndexOf(y))) === "${d}"); y.plain = "Snatch"; y.vr = ""; y.load = "${kg}"; y.s[0] = { reps: "${reps}", rir: "0", load: "${kg}", split: "", part: "", side: "", v: "" }; settings.str.today = { d: "${d}", l: ["Snatch"] }; render(); return 1; })()`); await pass(h, 300); };
  const D3 = await h.ev(`[...new Set(rows.map(y => isoDay(dateForIndex(dIndexOf(y)))))].sort().slice(0, 3)`);
  await snatch(D3[0], 100, 2); check("CONTROL Snatch reads the Train log", await max() > 100, await max());
  await h.page.clock.setFixedTime(new Date(D3[1] + "T16:00:00")); await h.ev(`(settings.str.today = { d: "${D3[1]}", l: ["Snatch"] }, render(), 1)`); await pass(h, 200); await typed("80"); check("Snatch: a typed max of 80 is used", await max() === 80, await max());
  await snatch(D3[2], 90, 2); check("Snatch: a later set in Train raises it, the older heavier set does not hide it", await max() > 90 && await max() < 100, await max());
  // a planned session done on another day counts by the time it was done, not by its planned day
  const late = async (at, kg) => { await h.ev(`(rows.forEach(y => { if (y.plain === "Snatch") { y.plain = "Goblet squat"; } }), (y => { y.plain = "Snatch"; y.vr = ""; y.at = "${at}"; y.load = "${kg}"; y.s[0] = { reps: "2", rir: "0", load: "${kg}", split: "", part: "", side: "", v: "" }; })(rows.find(y => isoDay(dateForIndex(dIndexOf(y))) === "${D3[1]}")), render(), 1)`); await pass(h, 300); };
  await h.page.clock.setFixedTime(new Date(D3[2] + "T18:00:00")); await h.ev(`(settings.str.today = { d: "${D3[2]}", l: ["Snatch"] }, render(), 1)`); await pass(h, 200);
  await late(D3[2] + "T17:00:00", 90); check("done after the typing, planned before it: counts", await max() > 90, await max());
  await late(D3[0] + "T17:00:00", 100); check("done before the typing, planned after it: does not count", await max() === 80, await max());
  await h.ev(`(settings.str.maxAt.Snatch[2] = +new Date("${D3[2]}T17:00:40"), render(), 1)`); await late(D3[2] + "T17:00", 90); check("done in the minute of the typing: counts (the stamp has no seconds)", await max() > 90, await max()); await late(D3[0] + "T17:00:00", 100);
  await h.ev(`(settings.str.maxAt.Snatch[2] = Date.now() + 864e5 * 300, render(), 1)`); await pass(h, 200); check("a typing time in the future (wrong clock) hides no set", await max() > 100, await max());
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
