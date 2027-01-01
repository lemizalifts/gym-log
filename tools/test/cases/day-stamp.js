/* DD2 (Kyle, 28 Dec): a finished day on the phone Today has an ink stamp in the free space over the tab bar. Its words follow the day. */
const { open, check, settle } = require("../lib.js");
const see = h => h.page.evaluate(() => { const s = document.querySelector("#view .daystamp"), r = s && s.getBoundingClientRect(); if (!r || !r.width) return null;
  const bar = document.getElementById(document.documentElement.classList.contains("exone") ? "top" : "tabs").getBoundingClientRect(), last = [...document.querySelectorAll("#view .tnode")].pop().getBoundingClientRect();
  return { words: [...s.querySelectorAll("text")].map(t => t.textContent).join(" | "), over: Math.round(r.top - last.bottom), under: Math.round(bar.top - r.bottom), left: r.left, right: innerWidth - r.right, ink: getComputedStyle(s).color }; });
// a finished day: every set up to today is logged with one load, every box counts as done; `best` lifts more today, `skip` = a session of this week that was skipped, `half` leaves the evening open
const day = async (date, o = {}) => {
  const h = await open({ token: true, sheet: true, hash: "#today", now: date + "T21:10:00", vp: o.vp || [402, 874], settings: { theme: o.dark ? "dark" : "light", ex: { one: o.hand ? 1 : 0 } }, ls: { "gl.privacySeen": "2026-12-24", "gl.practiceAsked": 1, "gl.holdHint": 1 } });
  await h.ev(`(() => { const i = dailyIndexFor(today0()), p = planFor(dateForIndex(i)), off = "${o.skip || ""}"; if (off) settings.rvMiss = { [p.week + "|" + off]: "skip" };
    for (const x of rows) if (x.week === p.week && x.day === off) continue; else if (x.week < p.week || (x.week === p.week && (!p.code || x.day <= p.code))) { x.load = ${!!o.best} && x.week === p.week && x.day === p.code ? "70" : "60"; x.s.forEach(s => { s.reps = "8"; s.w = x.load; }); }
    ls.set(skipKey(i), SECS.filter(([k]) => (p.code && p.code !== off || k !== "training") && (!${!!o.half} || k !== "day")).flatMap(([k]) => fieldsOf(k, i)).filter(f => f.length > 1).map(f => f[0]));
    const w = reviewWeekDefault(), a = lsBlk("gl.rvsteps"); a[w] = { read: 1, sets: 1, plan: 1, goals: 1, tape: 1, gyms: 1 }; localStorage.setItem("gl.rvsteps", JSON.stringify(a)); render(); return 1; })()`);
  await h.page.waitForTimeout(600); await h.page.evaluate(() => document.querySelector("[data-pt=loff]")?.click()); await h.page.waitForTimeout(600); await h.ev("Promise.resolve(dsLoad.p).then(() => 1)"); await settle(h.page);   // daystamp.js loads at first use
  return h;
};
const one = async (name, date, words, o) => { const h = await day(date, o), s = await see(h);
  check(name + (words ? ": the stamp says " + words : ": no stamp"), words ? s && s.words === words : !s, s);
  if (words) check(name + ": it touches no box, no edge and not the bar", s && s.over >= 0 && s.under >= 0 && s.left >= 22 && s.right >= 0, s);
  check(name + ": no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close(); return s; };
(async () => {
  const [leg, dark] = await Promise.all([one("leg day", "2026-12-23", "LEGS PAID IN FULL | DAY DONE | 23 DEC 2026"), one("new best, dark", "2026-12-24", "DAY DONE | NEW BEST | 24 DEC 2026", { best: 1, dark: 1 }), one("rest day", "2026-12-27", "DONE PROPERLY | DAY OFF | 27 DEC 2026")]);
  check("the ink follows the day and the theme", leg?.ink === "rgb(204, 58, 10)" && dark?.ink === "rgb(255, 106, 168)", [leg?.ink, dark?.ink]);
  await Promise.all([one("last session of the week", "2026-12-26", "PERFECT WEEK | DAY DONE | 26 DEC 2026", { best: 1 }), one("another day", "2026-12-24", "DONE PROPERLY | DAY DONE | 24 DEC 2026"), one("evening still open", "2026-12-23", "", { half: 1 })]);
  await Promise.all([one("320 px, no room", "2026-12-23", "", { vp: [320, 568] }), one("320 px, tall", "2026-12-23", "LEGS PAID IN FULL | DAY DONE | 23 DEC 2026", { vp: [320, 950] }), one("PC", "2026-12-23", "", { vp: [1280, 900] })]);
  await Promise.all([one("a skipped session today", "2026-12-23", "", { skip: "D3" }), one("a week with a skipped session is not a perfect week", "2026-12-26", "DONE PROPERLY | DAY DONE | 26 DEC 2026", { skip: "D2" })]);
  const h = await day("2026-12-23"), box = () => h.page.evaluate(() => { const d = document.querySelector("#view .c-morning details"); d.open = !d.open; });
  await box(); await h.page.waitForTimeout(400); check("an open box takes the space: the stamp goes", !(await see(h)));
  await box(); await h.page.waitForTimeout(400); check("the box is closed again: the stamp is back", !!(await see(h)));
  // Kyle 31 Dec: only with lots of space under the last box
  const room = () => h.page.evaluate(() => document.getElementById("tabs").getBoundingClientRect().top - [...document.querySelectorAll("#view .tnode")].pop().getBoundingClientRect().bottom);
  const to = async want => { const v = h.page.viewportSize(); await h.page.setViewportSize({ width: v.width, height: Math.round(v.height + want - await room()) }); await h.page.waitForTimeout(300); return [Math.round(await room()), !!(await see(h))]; };
  const few = await to(160), lots = await to(174); check("160 px of space is too little, 174 px is enough", few[0] === 160 && !few[1] && lots[0] === 174 && lots[1], [few, lots]);
  await h.page.click("#top [data-act=dprev]"); await h.page.waitForTimeout(500); check("an older day has no stamp", !(await see(h)));
  await h.browser.close();
})();
