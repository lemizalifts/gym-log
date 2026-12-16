/* Earlier blocks ("Block N Log" tabs) count for records, PBs, scores, history and charts; Train never shows them. */
const { open, check } = require("../lib.js");
const fill = (v, plain, load, sets) => { while (v.length < 47) v.push(""); v[2] = plain; v[26] = plain; v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
(async () => {
  // block 1 started 14 Dec 2026; this block starts 8 Mar 2027 (12 weeks later). Old block: leg press 200 kg x 10 in its week 5.
  const SEED = require("../seed.json"), lp = SEED.log.find(r => r[0] === "5" && r[1] === "D1" && /Leg press/.test(r[26] || ""));
  const old = JSON.parse(JSON.stringify(SEED.log)).map(r => r.slice()); const o = old.find(r => r[0] === "5" && r[1] === "D1" && r[26] === lp[26]); fill(o, lp[26], "200", [["10", "1"], ["9", "1"]]);
  const mut = D => { const t = D.targets.find(r => String(r[0]).startsWith("Week 1 start")); t[1] = "2027-03-08";
    D.hist = [{ n: 1, start: "2026-12-14", log: old }];
    const r = D.log.find(r => r[0] === "1" && r[1] === "D1" && r[26] === lp[26]); fill(r, lp[26], "180", [["10", "1"]]); };
  const h = await open({ now: "2027-03-08T18:00:00", hash: "#train", token: true, settings: { lastBlock: { n: 1, tops: {} }, blocks: { 1: { start: "2026-12-14" } } }, mut });
  await h.page.waitForTimeout(500);
  const r = JSON.parse(await h.ev(`JSON.stringify((() => { const a = hrows.filter(x => x.plain === ${JSON.stringify(lp[26])}); return { n: hrows.length, wk: a.map(x => x.week), date: a.map(sessDate), r: a.map(x => x.r), inRows: rows.some(x => x.arch) }; })())`));
  check("the old block's logged rows load as history", r.n >= 1 && r.wk.includes(-7) && r.r.every(v => v === null) && !r.inRows, r);
  check("their dates stay true (old week 5 Monday = 11 Jan 2027)", r.date.some(d => /11 Jan/.test(d)), r.date);
  const cur = await h.ev(`rows.find(x => x.week === 1 && x.day === "D1" && x.plain === ${JSON.stringify(lp[26])})`);
  check("this block's 180 kg is not a new best (old block had 200 kg)", (await h.ev(`isPR(rows.find(x => x.week === 1 && x.day === "D1" && x.plain === ${JSON.stringify(lp[26])}))`)) === false);
  check("records see the old block", await h.ev(`records().some(q => q.y.arch === 1)`) || await h.ev(`vrows().some(y => y.arch === 1)`));
  check("Train shows no old rows", await h.page.evaluate(() => ![...document.querySelectorAll(".card[data-i]")].some(c => +c.dataset.i < 0)) && await h.ev(`!dayRows(1, "D1").some(x => x.arch)`));
  await h.ev(`openHistory(rows.find(x => x.week === 1 && x.day === "D1" && x.plain === ${JSON.stringify(lp[26])}))`); await h.page.waitForTimeout(400);
  const t = await h.page.evaluate(() => document.body.innerText); 
  check("the exercise history lists the old session", /BLOCK 1 · WEEK 5 · MON 11 JAN\n(BEST\n)?200/i.test(t), (t.match(/[^\n]*200[^\n]*/) || [""])[0]);
  for (const hs of ["#progress", "#progress/strength", "#progress/review", "#plan"]) { await h.page.evaluate(hs => { location.hash = hs; }, hs); await h.page.waitForTimeout(500); }
  const rec = await h.page.evaluate(() => { location.hash = "#progress"; return new Promise(r => setTimeout(() => r(document.body.innerText), 500)); });
  check("records name the old block, not a minus week", !/Week -\d/i.test(rec), (rec.match(/[^\n]*Week -\d[^\n]*/i) || [""])[0]);
  check("no page errors (all views)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // no archive: nothing changes
  const h2 = await open({ now: "2026-12-16T18:00:00", hash: "#progress" }); await h2.page.waitForTimeout(400);
  check("no earlier block: no history rows, no errors", (await h2.ev("hrows.length")) === 0 && !h2.errs.length, h2.errs.slice(0, 2)); await h2.browser.close();
})();
