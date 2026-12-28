// Powerlifting page: the sessions of one training week are one week, from the first training day (28 Dec: Monday and Thursday counted as two).
// Also: a taken lighter week is kept by its date, and the weeks of an earlier block keep their number and stay together.
const { open, check, until } = require("../lib.js");
const set = (w, d, plain, load, rir) => `(y => { y.plain = "${plain}"; y.vr = ""; y.load = "${load}"; y.rir = y.rirBase = "2"; y.s[0] = { reps: "5", rir: "${rir}", load: "${load}", split: "", part: "", side: "", v: "" }; return 1; })(rows.find(y => y.week === ${w} && y.day === "${d}"))`;
const card = async (sets, now, more, opt) => {
  const h = await open({ now, hash: "#train", token: true, sheet: true, ...opt }); for (const s of sets) await h.ev(set(...s)); if (more) await h.ev(more);
  await h.ev(`(location.hash = "#progress/pl", 1)`); await until(h, `[...document.querySelectorAll("#view .pltab th")].some(e => e.textContent === "Planned")`);
  const t = await h.page.evaluate(() => { const tb = [...document.querySelectorAll("#view .pltab")].find(e => /Planned/.test(e.textContent)); return { rows: [...tb.querySelectorAll("tr")].slice(1).map(r => r.cells[0].textContent), hard: /Two weeks ran harder/.test(document.querySelector("#view").textContent) }; });
  return { h, t }; };
const S = "Barbell squat", labels = h => h.ev(`(() => { const d = document.createElement("div"); d.innerHTML = exPageHTML("${S}"); return [...d.querySelectorAll("svg.expc text")].map(e => e.textContent).filter(x => /^(Wk|Intro)/.test(x)); })()`), end = async h => { check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
(async () => {
  let { h, t } = await card([[1, "D1", S, 150, 1], [1, "D4", S, 152.5, 1]], "2026-12-20T09:00:00");
  check("two hard sessions in one week are one week", t.rows.join() === "Week 1", t); check("and give no lighter week", !t.hard, t);
  check("the exercise page has no second week for it", (await labels(h)).length === 0); await end(h);
  ({ h, t } = await card([[1, "D4", S, 150, 1], [2, "D1", S, 152.5, 1]], "2026-12-27T09:00:00"));
  check("hard sessions in two weeks still offer the lighter week", t.hard && t.rows.join() === "Week 1,Week 2", t); check("the exercise page shows both", (await labels(h)).join() === "Wk 1,Wk 2");
  // the tap: 5% lighter up to the end of the next week, and never again after a new block
  await h.ev(`(document.querySelector('[data-pl=ease][data-v=y]').click(), 1)`); const kg = (now, start) => h.page.clock.setFixedTime(new Date(now)).then(() => h.ev(`(() => { const o = plData().squat, was = start; ${start ? `start = new Date("${start}T00:00:00");` : ""} const v = plEase(o, wkIdx(dailyIndexFor(today0()))); start = was; return v; })()`));
  const e = [await kg("2026-12-27T09:00:00"), await kg("2027-01-03T09:00:00"), await kg("2027-01-04T09:00:00"), await kg("2027-03-09T09:00:00", "2027-03-08")];
  check("a taken lighter week ends after the next week, also when a new block starts", e.join() === "0.95,0.95,1,1", e);
  const old = [];
  for (const [now, start] of [["2026-12-28T09:00:00"], ["2027-01-04T09:00:00"], ["2027-01-07T09:00:00"], ["2027-03-23T09:00:00", "2027-03-08"]]) { await h.ev(`(settings.pl.ease.squat = { wk: 2, pick: "y" }, 1)`); old.push(await kg(now, start)); }
  check("a lighter week taken before the update runs to its end, and a later block does not read it", old.join() === "0.95,0.95,1,1", old);
  await h.ev(`(settings.pl.ease.squat = { wk: 1, pick: "y" }, render(), 1)`); await h.page.clock.setFixedTime(new Date("2026-12-27T09:00:00")); await h.ev("(render(), 1)");
  check("and its answer still shows", await h.ev(`/Done. This week's top set is 5% lighter/.test(document.querySelector("#view").textContent)`));
  check("a wrong saved date changes no load", await h.ev(`["zz", "21/12/2026", { a: 1 }, 9e9, null].every(d => { settings.pl.ease.squat = { d, pick: "y" }; return plEase({ key: "squat" }, 2) === 1; })`)); await end(h);
  // the last week of an earlier block: its days stay together and stay out of week 1 of this block
  const SEED = require("../seed.json"), fill = (v, l) => { while (v.length < 47) v.push(""); v[2] = v[26] = S; v[7] = v[29] = l; v[5] = "2"; v[8] = "5"; v[9] = "1"; return v; };
  const mut = D => { D.targets.find(r => String(r[0]).startsWith("Week 1 start"))[1] = "2027-03-08"; D.sid = "x"; D.hist = [{ n: 1, start: "2026-12-14", log: [["D1", "150"], ["D5", "152.5"]].map(([d, l]) => { const r = fill(JSON.parse(JSON.stringify(SEED.log.find(r => r[1] === "D1" && r[26]))), l); r[0] = "12"; r[1] = d; return r; }) }]; };
  ({ h, t } = await card([[1, "D1", S, 140, 2]], "2027-03-10T18:00:00", "", { mut, settings: { lastBlock: { n: 1, tops: {} }, blocks: { 1: { start: "2026-12-14" } } } }));
  check("the last week of an earlier block is one week, apart from week 1", t.rows.join() === "Week 12,Week 1" && !t.hard, t); await end(h);
  const same = D => { mut(D); D.targets.find(r => String(r[0]).startsWith("Week 1 start"))[1] = "2027-03-01"; };
  ({ h, t } = await card([[1, "D1", S, 140, 2]], "2027-03-06T18:00:00", "", { mut: same, settings: { lastBlock: { n: 1, tops: {} }, blocks: { 1: { start: "2026-12-14" } } } }));
  check("a week with days of both blocks has the number of this block", t.rows.join() === "Week 1", t); await end(h);
  ({ h, t } = await card([[1, "D1", S, 150, 2]], "2026-12-20T09:00:00", `(y => { hrows = [[-1, 5], [0, 6]].map(([week, bw]) => ({ ...y, s: y.s.map(z => ({ ...z })), week, bw, arch: 1, r: null })); return 1; })(rows.find(y => y.plain === "${S}"))`));
  check("weeks of an earlier block keep their own number", t.rows.join() === "Week 5,Week 6,Week 1", t); check("also on the exercise page", (await labels(h)).join() === "Wk 5,Wk 6,Wk 1", await labels(h)); await end(h);
})();
