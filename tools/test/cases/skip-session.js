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
    check(`${tag}: the list has "later" and "skip" for today`, /Do it later this week/.test(await txt(h, "#swsheet .sheetbody")) && /Skip it this week/.test(await txt(h, "#swsheet .sheetbody")), await txt(h, "#swsheet .sheetbody"));
    await tap(h, "#swsheet [data-act=swskip][data-v=skip]"); await wait(h, "!queue.length"); await h.page.waitForTimeout(400); await shot(h, tag + "-2-today");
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
    await h.ev("swSheet(2); 1"); await tap(h, "[data-swk='4']"); await tap(h, "#swsheet [data-act=swskip][data-v=skip]"); await h.page.waitForTimeout(300); await shot(h, tag + "-6-days");
    check(`${tag}: a second skip from the 7 days, the sheet stays open`, (await goal(h)) === "[4,4]" && /is skipped/.test(await txt(h, "#swsheet [role=status]")), await goal(h));
    await tap(h, "[data-swk='4']"); await tap(h, "#swsheet [data-act=swback]"); check(`${tag}: bring back from the 7 days`, (await goal(h)) === "[5,5]", await goal(h));
    await tap(h, "#swsheet [data-act=swclose]"); await wait(h, "!queue.length");
    const b = await phone(S, "2026-12-22T11:00:00"); await b.ev("loadAll()"); await wait(b, `!!settings.rvMiss`); check(`${tag}: a second phone sees it`, await b.ev(`skipped(2, "D2") && !skipped(2, "D5")`)); await b.browser.close();
    await go(h, "#today"); await tap(h, ".plancard [data-act=swback]"); await wait(h, "!queue.length"); check(`${tag}: Bring back on Today`, (await goal(h)) === "[6,6]" && /Train/i.test(await txt(h, ".plancard .plan")), await goal(h));
    check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // Undo; a logged set brings it back; a swap to a skipped session; the last session of the week
  let S = F.make(seed()), h = await phone(S, TUE); await wait(h, "setTab !== undefined && !queue.length");
  await h.ev(`swSkip(2, "D2", "skip"); 1`); await tap(h, "#swtoast [data-act=swback]"); check("Undo", (await goal(h)) === "[6,6]" && !(await h.page.$("#swtoast")));
  await h.ev(`swSkip(2, "D2", "skip"); swSkip(2, "D4", "skip"); 1`); await go(h, "#today"); await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(550);
  check("the list marks skipped ones and has no second skip row", !(await h.page.$("#swsheet [data-act=swskip]")) && ((await txt(h, "#swsheet .swlist")).match(/Skipped/gi) || []).length === 2, await txt(h, "#swsheet .swlist"));
  await tap(h, "#swsheet [data-act=swnow][data-c=D4]"); await wait(h, "!queue.length"); check("a skipped session picked for today is back, the other stays skipped", await h.ev(`!skipped(2, "D4") && skipped(2, "D2") && planFor(today0()).code === "D4"`));
  await tap(h, "#swtoast button"); await wait(h, "!queue.length"); check("Undo gives the day and the skip back", await h.ev(`skipped(2, "D4") && skipped(2, "D2") && planFor(today0()).code === "D2"`));
  await show(h, 2, "D2"); await logSet(h, await h.ev(`rows.indexOf(dayRows(2, "D2")[0])`), 0, 8, 2, 60); await wait(h, "!queue.length");
  check("a logged set brings the session back", await h.ev(`!skipped(2, "D2") && weekTally(2).n === 5 && weekTally(2).done === 1`), await goal(h));
  await h.ev(`swSkip(2, "D2", "skip"); 1`); check("a session with sets is never skipped", !(await h.ev(`skipped(2, "D2")`)));
  await h.browser.close();
  // later this week, no day chosen (Kyle 23 Dec 15:29): Tuesday's session waits; Wednesday, a rest day and the end of the week
  S = F.make(seed()); h = await phone(S, TUE); await wait(h, "setTab !== undefined && !queue.length"); await go(h, "#today");
  await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(550); await tap(h, "#swsheet [data-v=wait]"); await wait(h, "!queue.length"); await h.page.waitForTimeout(300);
  check("later: Today says Waiting, the goal is 5, the message says what happens", /Waiting/i.test(await txt(h, ".plancard .plan")) && (await goal(h)) === "[5,5]" && /waits for a day/.test(await txt(h, "#swtoast")) && !(await h.page.$(".swwait")), await txt(h, "#swtoast"));
  await tap(h, "#swtoast button"); check("later: Undo", (await goal(h)) === "[6,6]"); await h.ev(`swSkip(2, "D2", "wait"); 1`); for (let i = 0; i < 40 && !/wait/.test((S.tabs["App settings"].rows.find(r => r[0] === "rvMiss") || [])[1]); i++) await h.page.waitForTimeout(150); await h.browser.close();
  const WED = "2026-12-23T10:00:00", days = () => h.ev(`[0,1,2,3,4,5,6].map(k => (planFor(dateForIndex(11 + k)) || {}).code || "-").map(c => c[1] || "-").join("")`);
  h = await phone(S, WED); await h.ev("loadAll()"); await wait(h, `skipped(2, "D2") && !queue.length`); await go(h, "#today"); await shot(h, "later-wed");
  check("the next day offers it beside that day's own session", /^Upper A waits\. Do it today$/i.test(await txt(h, ".swwait")) && /Lower B/.test(await txt(h, ".plancard .plan b")), await txt(h, ".plancard"));
  const box = await h.page.evaluate(() => { const r = document.querySelector(".swwait"), b = r.querySelector("button"), q = b.getBoundingClientRect(), a = getComputedStyle(b, "::after"); b.scrollIntoView({ block: "center" }); const y = b.getBoundingClientRect(), hit = d => document.elementFromPoint(y.left + y.width / 2, y.top + y.height / 2 + d) === b; return { high: Math.round(r.offsetHeight), tap: Math.round(parseFloat(a.height)), hit: hit(-20) && hit(20) }; });
  check("that line is 34 px or less, its button takes taps over 40 px or more", box.high <= 34 && box.tap >= 40 && box.hit, box);
  await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(550); check("the list has it first, as Waiting", /^Upper A/.test(await h.page.evaluate(() => document.querySelector("#swsheet [data-act=swnow]").innerText)) && /Waiting/i.test(await txt(h, "#swsheet .swlist"))); await tap(h, "#swsheet [data-act=swclose]");
  const before0 = await days(); await tap(h, ".swwait button"); await wait(h, "!queue.length"); await h.page.waitForTimeout(300);
  check("Do it today: it is today's, that day's own session waits, no other day moves", (await days()) === "132456-" && await h.ev(`!skipped(2, "D2") && waits(2, "D3")`) && /Lower B waits for a day now/.test(await txt(h, "#swtoast")), [before0, await days(), await txt(h, "#swtoast")]);
  await tap(h, "#swtoast button"); await wait(h, "!queue.length"); check("Undo gives both back", (await days()) === "123456-" && await h.ev(`waits(2, "D2") && !skipped(2, "D3")`), await days());
  await h.ev("swSheet(2); 1"); await tap(h, "[data-swk='1']"); await tap(h, "[data-swk='6']"); await tap(h, "[data-act=swsave]"); await wait(h, "!queue.length");
  check("Change days: the waiting session gets Sunday, and counts again", (await days()) === "1-34562" && (await goal(h)) === "[6,6]", [await days(), await goal(h)]);
  await h.ev(`swSkip(2, "D3", "wait"); 1`); await wait(h, "!queue.length"); check("no page errors (later)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  S = F.make(seed()); h = await phone(S, "2026-12-27T10:00:00"); await wait(h, "setTab !== undefined && !queue.length"); await h.ev(`swSkip(2, "D2", "wait"); 1`); await go(h, "#today");
  check("a rest day offers it", /waits\./.test(await txt(h, ".swwait")), await txt(h, ".plancard")); await tap(h, ".swwait button"); await wait(h, "!queue.length");
  check("and takes it: it is Sunday's session, nothing else changes", (await days()) === "1-34562" && await h.ev(`!skipped(2, "D2") && weekTally(2).n === 6`), await days());
  await go(h, "#today"); await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(550); check("the last day of the week has no \"later\", only skip", !(await h.page.$("#swsheet [data-v=wait]")) && !!(await h.page.$("#swsheet [data-v=skip]"))); await h.browser.close();
  h = await phone(S, "2026-12-29T10:00:00"); await wait(h, "setTab !== undefined && !queue.length"); await h.ev(`swMark(2, { D3: "wait" }); 1`); check("after the week closes it is skipped", await h.ev(`skipped(2, "D3") && !waits(2, "D3") && offTxt(2, "D3") === "Skipped"`)); await go(h, "#today"); check("and the new week does not offer it", !(await h.page.$(".swwait"))); await h.browser.close();
  // review 24 Dec: pending marks in Change days, their Undo, a skipped session keeps the other days still, a double tap, a changed plan
  S = F.make(seed()); h = await phone(S, WED); await wait(h, "setTab !== undefined && !queue.length"); await h.ev(`swSkip(2, "D2", "wait"); swSheet(2); 1`);
  for (const k of [1, 2, 1, 6]) await tap(h, `[data-swk='${k}']`);
  await tap(h, "[data-act=swsave]"); await wait(h, "!queue.length"); check("Change days: a session that gave its day away and got Sunday does not wait", (await days()) === "1-24563" && (await goal(h)) === "[6,6]", [await days(), await goal(h)]);
  await tap(h, "#swtoast button"); await wait(h, "!queue.length"); check("Change days: Undo gives the waiting mark back", (await days()) === "123456-" && await h.ev(`waits(2, "D2")`), [await days(), await goal(h)]);
  await h.ev(`swSkip(2, "D2", ""); swSkip(2, "D3", "skip"); 1`); await go(h, "#today"); await tap(h, ".plancard .swgo"); await h.page.waitForTimeout(550); await tap(h, "#swsheet [data-act=swnow][data-c=D2]"); await wait(h, "!queue.length");
  check("an open session in place of a skipped one: no other day moves", (await days()) === "132456-" && await h.ev(`skipped(2, "D3") && !waits(2, "D3") && !skipped(2, "D2")`), await days());
  await tap(h, "#swtoast button"); await h.ev(`swSkip(2, "D3", ""); swSkip(2, "D2", "wait"); 1`); await go(h, "#today"); await h.page.waitForTimeout(600); await tap(h, ".swwait button"); await h.page.waitForTimeout(120); await h.page.evaluate(() => document.querySelector(".swwait button")?.click()); await wait(h, "!queue.length");
  check("a double tap on Do it today counts once", (await days()) === "132456-" && await h.ev(`waits(2, "D3")`), await days());
  await h.ev(`settings.rvMiss = { "2|D4": "tired" }; swSkip(2, "D4", "skip"); 1`); await tap(h, "#swtoast button"); check("Undo gives a reason back with no new message", await h.ev(`settings.rvMiss["2|D4"] === "tired" && !document.getElementById("swtoast")`));
  await h.ev(`settings.rvMiss = { "2|D4": "tired", "2|D5": "skip", "2|D6": "wait" }; 1`); const old = await h.ev(`JSON.stringify(wkReset().rvMiss)`); check("a new plan drops the skips and keeps the reasons, the old value comes back for a failed write", (await h.ev(`JSON.stringify(settings.rvMiss)`)) === '{"2|D4":"tired"}' && /D5.*skip/.test(old), old);
  check("no page errors (review)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // the run of weeks: week 1 done, all of week 2 skipped
  S = F.make(seed()); h = await phone(S, "2026-12-29T10:00:00"); await wait(h, "setTab !== undefined && !queue.length");
  await h.ev(`rows.forEach(x => { if (x.week === 1 || (x.week === 2 && x.day === "D1")) { x.s[0].reps = "8"; x.s[0].rir = "2"; } }); 1`);
  const run = () => h.ev("streaks().weeks"), before = await run();
  await h.ev(`for (const c of ["D2", "D3", "D4", "D5", "D6"]) swSkip(2, c, "skip"); 1`); check("the skipped sessions do not break the run of weeks", before === 0 && (await run()) === 2, [before, await run()]);
  await go(h, "#progress/review"); await h.page.waitForTimeout(500); const rv = await txt(h, "#view"); check("the Sunday review does not list or blame them", !/missed/i.test(rv) && !h.errs.length, h.errs.slice(0, 3));
  check("coach: the skip changes no set, load or plan row", JSON.stringify(S.tabs.Program.rows) === JSON.stringify(F.make(seed()).tabs.Program.rows));
  await h.browser.close();
})();
