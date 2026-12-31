// Powerlifting page, "On the platform" (28 Dec): a tap on another attempt style erased the calls, finished weights moved with a new max,
// the calls of a past meet stayed for the next one, and "Use it" did nothing after a missed second deadlift.
const { open, check } = require("../lib.js");
const fill = (v, plain, load) => { while (v.length < 47) v.push(""); v[26] = plain; v[7] = v[29] = load; v[8] = "3"; v[9] = "2"; };
const mut = D => [["D1", "Squat", 160], ["D2", "Competition bench press", 110], ["D3", "Deadlift", 190]].forEach(([d, n, w]) => fill(D.log.find(r => r[0] === "4" && r[1] === d), n, String(w)));
const page = async (pl, more) => {
  const h = await open({ now: "2027-01-14T10:00:00", hash: "#progress/pl", mut, settings: { std: "m", pl: { date: "2027-01-14", name: "Test open", goal: {}, ...pl } }, ...more });
  await h.page.waitForSelector(".platt9", { state: "attached" }); return h; };
const tap = (h, a, v) => h.page.evaluate(([a, v]) => document.querySelector(`[data-pl=${a}]${v == null ? "" : `[data-v="${v}"]`}`).click(), [a, v]);
const cells = h => h.page.evaluate(() => [...document.querySelectorAll(".platt9 td.n")].map(e => e.textContent.trim()));
const att = h => h.ev(`JSON.stringify((settings.pl.calls || []).at(-1) || settings.pl.att)`), was = async (h, o) => JSON.stringify(await h.ev(`settings.pl.att`)) === JSON.stringify(o), end = async h => { check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
(async () => {
  let h = await page(); const saved = await att(h);
  check("only looking at the page saves no attempts", saved === undefined || saved === null, saved);
  const plan = await cells(h); await tap(h, "att", 1); await tap(h, "att", 0);
  await tap(h, "style", "send"); let c = await cells(h);
  check("another style keeps the calls and their weights", c[0] === plan[0] + " ✓" && c[1] === plan[1] + " ✗", { plan, c });
  check("the open lifts take the new style", c[3] !== plan[3] && !/[✓✗]/.test(c[3]), { plan, c });
  await h.ev(`(rows.find(y => y.week === 4 && y.day === "D1").s[0].load = "200", 1)`); await tap(h, "style", "std"); c = await cells(h);
  check("a heavier squat logged later does not change a finished attempt", c[0] === plan[0] + " ✓" && c[1] === plan[1] + " ✗" && c[2] === plan[1], { plan, c });
  await tap(h, "attundo"); check("Undo last opens the second squat again", !/[✓✗]/.test((await cells(h))[1])); await end(h);

  // the next meet starts empty, and the calls of the last one stay in the settings
  const old = { s: "std", res: [true, false], w: [150, 155], take: 0, d: "2027-01-10" };
  h = await page({ att: old, date: "2027-03-07" }); c = await cells(h); check("a new meet date starts with no calls", !c.some(x => /[✓✗]/.test(x)), c);
  await tap(h, "att", 1); check("the calls of the last meet are kept", await was(h, old) && JSON.parse(await att(h)).res.join() === "true", await att(h)); await end(h);
  h = await page({ att: { ...old, d: "2027-01-15" }, date: "2027-01-14" }); check("a meet date corrected to today keeps the calls", (await cells(h))[0] === "150 ✓", await cells(h)); await end(h);
  for (const [why, o] of [["a meet of today", { ...old, d: "2027-01-14" }], ["a meet saved by an older version", { s: "std", res: [true, false], take: 0 }]]) {
    h = await page({ att: o, date: "2027-03-07" }); c = await cells(h); check(`${why}: its calls do not show for the next meet`, !c.some(x => /[✓✗]/.test(x)), c);
    await tap(h, "att", 1); check(`${why}: its calls stay as they were`, await was(h, o) && JSON.parse(await att(h)).res.join() === "true", await att(h)); await end(h); }
  const v0 = { s: "std", res: [true], take: 0 };
  h = await page({ att: v0 }); check("calls saved by an older version still show", (await cells(h))[0] === plan[0] + " ✓", await cells(h));
  await tap(h, "att", 0); c = await cells(h); check("a new call goes on from them", c[0] === plan[0] + " ✓" && c[1] === plan[1] + " ✗", c); check("and the entry of the older version stays as it was", await was(h, v0), await h.ev(`JSON.stringify(settings.pl.att)`));
  await tap(h, "attundo"); await tap(h, "attundo"); check("Undo last to the start empties the calls, not the older entry", !(await cells(h)).some(x => /[✓✗]/.test(x)) && await was(h, v0)); await end(h);
  h = await page({ att: old, calls: [{ ...old, d: "2027-01-12" }], date: "2027-03-07" }); await tap(h, "att", 1); check("a third meet keeps the calls of the first two", await was(h, old) && (await h.ev(`JSON.stringify(settings.pl.calls.map(t => t.d))`)) === '["2027-01-12","2027-03-07"]', await h.ev(`JSON.stringify(settings.pl.calls)`)); await end(h);

  // the date of the meet goes away and comes back, or was some days wrong
  const good = async h => (await cells(h)).filter(x => /[✓✗]/.test(x)).length, setDate = (h, d) => h.ev(`(settings.pl.date = "${d}", render(), 1)`);
  h = await page(); for (const v of [1, 1, 0]) await tap(h, "att", v);
  const line = await h.page.evaluate(() => (document.querySelector("[data-plo='On the platform'] summary") || {}).textContent); check("the closed line on a phone counts the new calls", /3 of 9/.test(line), line);
  await setDate(h, "2027-01-21"); check("a meet a week later starts empty", await good(h) === 0, await cells(h)); await tap(h, "att", 1);
  await setDate(h, "2027-01-14"); check("back to the first meet: its three calls show", await good(h) === 3, await cells(h));
  await tap(h, "att", 1); check("the next call joins them, with one entry for each meet", await good(h) === 4 && await h.ev(`settings.pl.calls.map(t => t.d + ":" + t.res.length).sort().join()`) === "2027-01-14:4,2027-01-21:1", await h.ev(`JSON.stringify(settings.pl.calls)`)); await end(h);
  h = await page(); for (const v of [1, 1, 0]) await tap(h, "att", v);
  await setDate(h, "2027-01-21"); await tap(h, "att", 1); await setDate(h, ""); check("no meet date: the calls of today show, not those of a later meet", await good(h) === 3, await cells(h));
  await tap(h, "att", 1); await setDate(h, "2027-01-14"); check("a call without a meet date joins the calls of today", await good(h) === 4 && await h.ev(`settings.pl.calls.length`) === 2, await h.ev(`JSON.stringify(settings.pl.calls)`)); await end(h);
  h = await page({ calls: [{ ...old, d: "2026-12-01" }], date: "" }); check("no meet date and only an older meet: its calls show, as before", await good(h) === 2, await cells(h)); await end(h);
  for (const [why, d, date] of [["one day early", "2027-01-13", "2027-01-14"], ["two days early", "2027-01-12", "2027-01-14"], ["one day late, seen two days after the meet", "2027-01-13", "2027-01-12"], ["a week late, corrected to today", "2027-01-21", "2027-01-14"]]) {
    h = await page({ calls: [{ ...old, d }], date }); check(`a meet date that was ${why}: the calls stay`, await good(h) === 2, await cells(h)); await end(h); }
  for (const bad of [{ calls: {} }, { calls: [{}, null] }, { att: "x" }, { att: { s: "std" } }]) {
    h = await page(bad); await tap(h, "att", 1); check(`a damaged entry does not stop the page: ${JSON.stringify(bad)}`, await good(h) === 1, await cells(h)); await end(h); }

  // the last deadlift: a small raise to the next level, after a miss too
  const res = [true, true, false, true, true, true, true, false];
  h = await page({ att: { s: "std", res, take: 0 } }); await h.ev(`(D.daily.forEach(r => { r[8] = "80"; }), render(), 1)`); const offer = await h.page.evaluate(() => (document.querySelector("[data-pl=take]") || { dataset: {} }).dataset.v);
  check("the page offers a weight for the last deadlift", offer === "205", offer);
  if (offer) { await tap(h, "take"); const now = await h.page.evaluate(() => document.querySelector(".platt9 td.cur").textContent.trim().replace(/,/g, "")); check("Use it sets that weight after a missed second", +now === +offer, { now, offer }); check("and the label no longer says repeat", !(await h.page.evaluate(() => /Repeat after a no lift/.test(document.querySelector("#view").textContent))));
    await tap(h, "att", 1); check("the good lift counts with that weight", (await cells(h))[8].replace(/,/g, "") === offer + " ✓", await cells(h)); }
  await end(h);
})();
