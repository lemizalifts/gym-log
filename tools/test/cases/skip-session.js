// Skip a session that can't be made (Kyle 23 Dec 15:02): no 0/X in Plan or on Train, not in the week's goal, and it can come back.
const { open, check, logSet } = require("../lib.js"), F = require("../fakesheet.js"), fs = require("fs"), path = require("path");
const seed = () => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seed.json")));
const TUE = "2026-12-22T10:00:00";   // Tue of week 2: D1 Mon ... D6 Sat, Sun rest
const wait = async (h, code, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await h.ev(code)) return true; await h.page.waitForTimeout(150); } return false; };
const tap = (h, sel) => h.page.evaluate(q => { const b = document.querySelector(q); if (!b) throw new Error("no " + q); b.click(); }, sel);
const txt = (h, sel) => h.page.evaluate(q => (document.querySelector(q)?.innerText || "").replace(/\s+/g, " "), sel);
const go = async (h, hash) => { await h.ev(`location.hash = "${hash}"; tDay = null; render(); 1`); await h.page.waitForTimeout(300); };
const show = async (h, w, d) => { await h.ev(`week = ${w}; day = "${d}"; curEx = 0; location.hash = "#train"; render(); 1`); await h.page.waitForTimeout(250); };
const phone = (S, now, x = {}) => open(Object.assign({ now, hash: "#today", token: true, google: S.handler }, x));
const goal = h => h.ev(`JSON.stringify([wkGoalOf(2).t, weekTally(2).n])`);
const shot = async (h, n) => { if (process.env.SHOTS) await h.page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
(async () => {
  for (const [vp, tag] of [[[320, 640], "320"], [[390, 844], "390"], [[1280, 800], "PC"]]) {
    const S = F.make(seed()), h = await phone(S, TUE, { vp }), log0 = JSON.stringify(S.tabs.Log.rows);
    await wait(h, "setTab !== undefined && !queue.length"); await go(h, "#today");
    await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(550); await shot(h, tag + "-1-list");
    check(`${tag}: the list has a skip row for today`, /Can't train today/.test(await txt(h, "#swsheet .sheetbody")), await txt(h, "#swsheet .sheetbody"));
    await tap(h, "#swsheet [data-act=swskip]"); await wait(h, "!queue.length"); await h.page.waitForTimeout(400); await shot(h, tag + "-2-today");
    check(`${tag}: the message says the new goal`, /is skipped\. This week's goal is now 5 sessions/.test(await txt(h, "#swtoast")), await txt(h, "#swtoast"));
    check(`${tag}: Today says Skipped, with Bring back and Swap, and no Train button`, /Skipped/i.test(await txt(h, ".plancard .plan")) && (await h.page.$$eval(".plancard .plan>.btn", b => b.map(x => x.textContent.trim()).join())) === "Bring back,Swap", await txt(h, ".plancard"));
    check(`${tag}: week goal and weeks on target count 5`, (await goal(h)) === "[5,5]", await goal(h));
    check(`${tag}: nothing runs off the side`, await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await show(h, 2, "D2"); await shot(h, tag + "-3-train");
    const top = await txt(h, "#top"); check(`${tag}: Train says Skipped, not 0 of X`, /Skipped/i.test(top) && !/\b0 of \d+ sets/.test(top), top);
    check(`${tag}: the day button is marked`, await h.page.evaluate(() => document.querySelector("[data-tday=D2]").classList.contains("skip")));
    await go(h, "#plan/week"); await h.ev("planWeek = 2; render(); 1"); await h.page.waitForTimeout(300); await shot(h, tag + "-4-plan-week");
    check(`${tag}: Plan > Week says Skipped`, /Skipped/i.test(await txt(h, "#view")), (await txt(h, "#view")).slice(0, 400));
    await go(h, "#plan/program"); await h.ev("planWeek = 2; render(); 1"); await h.page.waitForTimeout(400); await shot(h, tag + "-5-plan-program");
    check(`${tag}: Plan > Program says Skipped`, /Skipped/i.test(await txt(h, "#view")), (await txt(h, "#view")).slice(0, 400));
    check(`${tag}: no Log cell changed`, JSON.stringify(S.tabs.Log.rows) === log0);
    const row = S.tabs["App settings"].rows.find(r => r[0] === "rvMiss"); check(`${tag}: saved in the sheet`, !!row && /"2\|D2":"skip"/.test(row[1]), row);
    // more than one, from Change days; then bring one back
    await h.ev("swSheet(2); 1"); await tap(h, "[data-swk='4']"); await tap(h, "#swsheet [data-act=swskip]"); await h.page.waitForTimeout(300); await shot(h, tag + "-6-days");
    check(`${tag}: a second skip from the 7 days, the sheet stays open`, (await goal(h)) === "[4,4]" && /is skipped/.test(await txt(h, "#swsheet [role=status]")), await goal(h));
    await tap(h, "[data-swk='4']"); await tap(h, "#swsheet [data-act=swback]"); check(`${tag}: bring back from the 7 days`, (await goal(h)) === "[5,5]", await goal(h));
    await tap(h, "#swsheet [data-act=swclose]"); await wait(h, "!queue.length");
    const b = await phone(S, "2026-12-22T11:00:00"); await b.ev("loadAll()"); await wait(b, `!!settings.rvMiss`); check(`${tag}: a second phone sees it`, await b.ev(`skipped(2, "D2") && !skipped(2, "D5")`)); await b.browser.close();
    await go(h, "#today"); await tap(h, ".plancard [data-act=swback]"); await wait(h, "!queue.length"); check(`${tag}: Bring back on Today`, (await goal(h)) === "[6,6]" && /Train/i.test(await txt(h, ".plancard .plan")), await goal(h));
    check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // Undo; a logged set brings it back; a swap to a skipped session; the last session of the week
  let S = F.make(seed()), h = await phone(S, TUE); await wait(h, "setTab !== undefined && !queue.length");
  await h.ev(`swSkip(2, "D2", true); 1`); await tap(h, "#swtoast [data-act=swback]"); check("Undo", (await goal(h)) === "[6,6]" && !(await h.page.$("#swtoast")));
  await h.ev(`swSkip(2, "D2", true); swSkip(2, "D4", true); 1`); await go(h, "#today"); await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(550);
  check("the list marks skipped ones and has no second skip row", !(await h.page.$("#swsheet [data-act=swskip]")) && ((await txt(h, "#swsheet .swlist")).match(/Skipped/gi) || []).length === 2, await txt(h, "#swsheet .swlist"));
  await tap(h, "#swsheet [data-act=swnow][data-c=D4]"); await wait(h, "!queue.length"); check("a skipped session picked for today is back, the other stays skipped", await h.ev(`!skipped(2, "D4") && skipped(2, "D2") && planFor(today0()).code === "D4"`));
  await tap(h, "#swtoast button"); await wait(h, "!queue.length"); check("Undo gives the day and the skip back", await h.ev(`skipped(2, "D4") && skipped(2, "D2") && planFor(today0()).code === "D2"`));
  await show(h, 2, "D2"); await logSet(h, await h.ev(`rows.indexOf(dayRows(2, "D2")[0])`), 0, 8, 2, 60); await wait(h, "!queue.length");
  check("a logged set brings the session back", await h.ev(`!skipped(2, "D2") && weekTally(2).n === 5 && weekTally(2).done === 1`), await goal(h));
  await h.ev(`swSkip(2, "D2", true); 1`); check("a session with sets is never skipped", !(await h.ev(`skipped(2, "D2")`)));
  await h.browser.close();
  // the run of weeks: week 1 done, all of week 2 skipped
  S = F.make(seed()); h = await phone(S, "2026-12-29T10:00:00"); await wait(h, "setTab !== undefined && !queue.length");
  await h.ev(`rows.forEach(x => { if (x.week === 1 || (x.week === 2 && x.day === "D1")) { x.s[0].reps = "8"; x.s[0].rir = "2"; } }); 1`);
  const run = () => h.ev("streaks().weeks"), before = await run();
  await h.ev(`for (const c of ["D2", "D3", "D4", "D5", "D6"]) swSkip(2, c, true); 1`); check("the skipped sessions do not break the run of weeks", before === 0 && (await run()) === 2, [before, await run()]);
  await go(h, "#progress/review"); await h.page.waitForTimeout(500); const rv = await txt(h, "#view"); check("the Sunday review does not list or blame them", !/missed/i.test(rv) && !h.errs.length, h.errs.slice(0, 3));
  check("coach: the skip changes no set, load or plan row", JSON.stringify(S.tabs.Program.rows) === JSON.stringify(F.make(seed()).tabs.Program.rows));
  await h.browser.close();
})();
