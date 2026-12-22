/* T56 (phone clock years out) and C40 (clock moved on purpose): a "Done at" stamp (Log AV) that cannot belong to its
   session is not used by rule R12 (back after a gap). Before the fix a session logged while the phone said 2017, or a
   phone that says 2037 today, made the coach cut the sets in half and the load by 25% ("back after 3,650 days"). */
const { open, check } = require("../lib.js");
const NOW = "2027-01-11T18:10:00";   // Monday of week 5, session D1 (quads)
const LIFTS = ["Leg press (feet low)", "Pendulum squat"];
const seed = stamp => D => { for (const n of LIFTS) [3, 4].forEach(w => { const v = D.log.find(q => q[0] === String(w) && q[1] === "D1" && q[26] === n); while (v.length < 48) v.push("");
  v[7] = "100"; v[8] = "12"; v[9] = "1"; v[29] = "100"; v[47] = stamp(w); }); };
const gap = async (now, stamp, wk = 5) => { const h = await open({ now, hash: "#train", token: true, mut: seed(stamp), tz: "Europe/London" });
  const r = await h.ev(`(() => { const x = rows.find(y => y.week === ${wk} && y.day === "D1" && y.plain === "Leg press (feet low)"); return { gap: gapOf(x), sets: x.sets, base: x.setsBase }; })()`);
  r.errs = h.errs.slice(0, 2); await h.browser.close(); return r; };
(async () => {
  let a = await gap(NOW, w => (w === 3 ? "2026-12-28" : "2027-01-04") + "T18:00");
  check("true stamps 7 days ago: no gap", a.gap === 0, a);
  a = await gap(NOW, w => (w === 3 ? "2017-01-02" : "2017-01-09") + "T18:00");
  check("weeks 3 and 4 logged while the phone said 2017: no gap of 10 years", a.gap === 0, a);
  a = await gap(NOW, w => (w === 3 ? "2026-12-28" : "2037-01-04") + "T18:00");
  check("week 4 logged while the phone said 2037: no 14-day gap from week 3", a.gap === 0, a);
  a = await gap("2037-01-11T18:10:00", w => (w === 3 ? "2026-12-28" : "2027-01-04") + "T18:00");
  check("the phone says 2037 today: week 5 is not 'back after 10 years'", a.gap === 0, a);
  a = await gap("2027-02-08T18:10:00", w => (w === 3 ? "2026-12-28" : "2027-01-04") + "T18:00", 9);
  check("a true 35-day break (week 4 to week 9) still counts", a.gap === 35, a);
  a = await gap("2027-06-01T18:10:00", w => (w === 3 ? "2026-12-28" : "2027-01-04") + "T18:00", 9);
  check("back 5 months after week 4 (review): the gap still counts", a.gap > 140, a);
  { const h = await open({ now: "2027-05-25T18:10:00", hash: "#train", token: true, tz: "Europe/London", mut: D => { for (const n of LIFTS) [[4, "2027-01-04T18:00"], [5, "2027-05-24T18:00"]].forEach(([w, at]) => { const v = D.log.find(q => q[0] === String(w) && q[1] === "D1" && q[26] === n); while (v.length < 48) v.push(""); v[7] = "100"; v[8] = "12"; v[9] = "1"; v[29] = "100"; v[47] = at; }); } });
    const g = await h.ev(`gapOf(rows.find(y => y.week === 6 && y.day === "D1" && y.plain === "Leg press (feet low)"))`); await h.browser.close();
    check("back after 5 months, week 5 logged yesterday: week 6 is not 'back after a gap' (CI review)", g === 0, g); }
  a = await gap(NOW, w => (w === 3 ? "2026-12-28" : "2037-01-04") + "T18:00", 4);
  check("a logged session with a thrown-out stamp keeps its own gap from the week before (review)", a.gap === 0 || a.gap >= 7, a);
})();
// rest timer: the phone's clock jumps back (10 years, or 1 hour) during a rest or before a reload
(async () => {
  const save = (h, i) => h.page.evaluate(i => { const c = document.querySelector('.card[data-i="' + i + '"]'), set = c.querySelector('[data-k="0"]'), f = (e, t) => e.dispatchEvent(new Event(t, { bubbles: true }));
    const ld = c.querySelector('[data-a=load]'); ld.value = '100'; f(ld, 'input'); f(ld, 'change'); const r = set.querySelector('[data-a=reps]'); r.value = '8'; f(r, 'input'); set.querySelector('.rir button[data-v="2"]').click(); set.querySelector('[data-a=save]').click(); }, i);
  const tm = h => h.page.evaluate(() => [document.getElementById('timer').classList.contains('on'), document.getElementById('tT').textContent]);
  for (const [back, label] of [[10 * 365 * 864e5, "10 years"], [36e5, "1 hour"]]) {
    const h = await open({ now: "2026-12-14T09:00:00", hash: "#train" });
    await h.ev("curEx = 0; render()"); await h.page.waitForTimeout(200); const i = await h.ev("rows.indexOf(dayRows(week, day)[0])"); await save(h, i); await h.page.waitForTimeout(400);
    await h.page.clock.setSystemTime(new Date(Date.parse("2026-12-14T09:00:05") - back)); await h.page.waitForTimeout(600);
    let t = await tm(h); check(`clock back ${label} during a rest: the timer never shows more than the rest`, !t[0] || /^[0-3]:\d\d$/.test(t[1]), t);
    await h.page.reload(); await h.page.waitForTimeout(500); t = await tm(h);
    check(`clock back ${label}, then a reload: no rest of hours comes back`, !t[0] || /^[0-3]:\d\d$/.test(t[1]), t);
    await h.page.evaluate(() => { localStorage.setItem("gl.rest", JSON.stringify({ end: Date.now() + 180000, txt: "Rest", at: Date.now() })); });
    await h.page.clock.setSystemTime(new Date((await h.page.evaluate(() => Date.now())) - 36e5)); await h.page.reload(); await h.page.waitForTimeout(500);
    await h.page.clock.fastForward(90000); await h.page.reload(); await h.page.waitForTimeout(500); t = await tm(h);
    check(`clock back ${label}: 90 s later a second reload does not start the rest again (review)`, t[0] && /^1:[23]\d$/.test(t[1]), t);
    await h.page.evaluate(() => document.getElementById("tSkip").click());
    await h.page.clock.setSystemTime(new Date((await h.page.evaluate(() => Date.now())) - 1800000)); await h.page.waitForTimeout(400);
    await h.ev(`startRest(rows[${i}], 0)`); await h.page.waitForTimeout(600); t = await tm(h);
    check(`clock back ${label}, then back 30 min between rests: the next rest is not cut short (review)`, t[0] && /^[23]:\d\d$/.test(t[1]), t);
    await h.browser.close();
  }
})();
