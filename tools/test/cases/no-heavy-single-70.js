/* Rulebook OL10, issue 568: from age 70 no plan target, retest or SBD line asks for a set of 1 or 2 reps or for a max, and a logged set of 1 or 2 reps
   stays in the log but sets no estimated max and raises no load. Age 69 and an unknown age keep everything as it was. */
const { open, check } = require("../lib.js");
const fill = (v, plain, load, sets) => { while (v.length < 47) v.push(""); v[26] = plain; v[7] = load; sets.forEach(([r, q, w], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = w || load; }); };
const LIFTS = [["D1", "Squat", 80], ["D2", "Competition bench press", 50], ["D3", "Deadlift", 100]];
// each week: a set of 5; in week 4 also a single at +30%
const mut = D => LIFTS.forEach(([d, n, w0]) => { for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) { r[4] = "2-5"; fill(r, n, String(w0), w === 4 ? [["5", "2"], ["1", "1", String(w0 * 1.3)]] : [["5", "2"]]); } }
  const n5 = D.log.find(r => r[0] === "5" && r[1] === d); if (n5) { n5[4] = "2-5"; fill(n5, n, "", []); } });
const only5 = D => { mut(D); D.log.forEach(r => { if (r[0] === "4" && r[10] === "1") r[10] = r[11] = r[30] = ""; }); };
const pl = { date: "2027-02-24", name: "Spring open", goal: { bench: 70 }, start: {}, style: "std" };
const who = { "age 69": { dob: "1957-06-01" }, "age 70": { dob: "1956-06-01" }, "age not known": {} };
const ASK = /\bsingles?\b|× ?[12]\b|1 rep\b|best single|attempt|opener|prove it/i;
(async () => {
  for (const [name, s] of Object.entries(who)) {
    const old = name === "age 70", st = { std: "m", exp: "3plus", styles: ["power"], trMode: "str", pl, ...s }, at = { now: "2027-01-14T19:00:00", hash: "#progress/pl" };
    const h = await open({ ...at, mut, settings: st }); await h.page.waitForTimeout(600);
    await h.page.evaluate(() => document.querySelectorAll(".stl").forEach(d => { d.open = true; }));
    const t = await h.page.evaluate(() => document.querySelector("#view").innerText), chips = await h.page.evaluate(() => [...document.querySelectorAll("#view [data-pl=reps]")].map(b => b.textContent).join(" "));
    check(`${name}: the SBD page ${old ? "asks for no single, attempt or max" : "keeps meet, attempts and singles"}`, ASK.test(t) === !old, (t.match(new RegExp(".*(" + ASK.source + ").*", "i")) || [])[0]);
    check(`${name}: top set reps`, chips === (old ? "3 5" : "1 2 3 5"), chips);
    const tr = await h.ev(`(plReps = 1, settings.goals = ["strength"], trSbdHtml())`), _g = await h.ev('(settings.goals = [], 1)'), x = +(tr.match(/× (\d+)/) || [])[1];
    check(`${name}: Train asks for ${old ? "3 reps or more" : "the picked reps"}`, old ? x >= 3 && !/This week/.test(tr) : x > 0, tr.slice(-200));
    const reps = await h.ev(`rows.filter(x => x.plain === "Squat").map(x => String(x.reps))`);
    check(`${name}: a plan target of 2-5 shows as ${old ? "3-5" : "2-5"}`, reps.length === 5 && reps.every(r => r === (old ? "3-5" : "2-5")), reps);
    check(`${name}: the sheet copy keeps 2-5`, await h.ev(`D.log.filter(r => r[26] === "Squat").every(r => r[4] === "2-5")`));
    check(`${name}: other rep ranges are as written`, await h.ev(`minReps("8-12") === "8-12" && minReps("AMRAP") === "AMRAP" && minReps("3-5") === "3-5" && minReps("") === ""`));
    const b = await h.ev(`(async () => { await plApiLoad(); const f = exp => [...new Set(pbBuild({ days: 4, exp, style: "power", pri: [], kit: "full", weeks: 8, inj: [], goal: "strength" }).weeks[0].sessions.flatMap(s => s.ex.map(x => x.reps)))]; return { adv: f("adv"), neu: f("new") }; })()`);
    const lowest = Math.min(...b.adv.map(r => parseInt(r)));
    check(`${name}: the builder's lowest target is ${old ? 3 : 2}`, lowest === (old ? 3 : 2), b.adv);
    check(`${name}: the new-lifter plan is the same`, !b.neu.some(r => parseInt(r) < 6), b.neu);
    // estimated max and next load: with the single against without it
    const num = `(() => { const B = compBest(), x = rows.find(y => y.week === 5 && y.plain === "Squat"); return { e: B.squat.e1, r: B.squat.r, sbd: plData().squat.e1, st: sessE1(rows.find(y => y.week === 4 && y.plain === "Squat"), stdOf("Squat"), 80).top.r, co: coach(x).load, logged: rows.find(y => y.week === 4 && y.plain === "Squat").s[1].reps }; })()`;
    const N = await h.ev(num), h5 = await open({ ...at, mut: only5, settings: st }), N5 = await h5.ev(num); await h5.browser.close();
    check(`${name}: the single stays in the log`, String(N.logged) === "1", N);
    check(`${name}: the estimated max ${old ? "comes from the set of 5" : "counts the single"}`, old ? N.r === 5 && N.st === 5 && N.e === N5.e && N.sbd === N5.sbd : N.r === 1 && N.e > N5.e, [N, N5]);
    if (old) check(`${name}: the single does not raise the next load`, N.co <= N5.co, [N.co, N5.co]);
    const few = await h.ev(`(() => { const x = rows.find(y => y.week === 5 && y.plain === "Squat"), p = rows.find(y => y.week === 4 && y.plain === "Squat"); p.s[0].reps = "2"; p.s[0].rir = "4"; p.s[0].load = "80"; p.s[1].reps = ""; p.load = "80"; return coach(x); })()`);
    if (old) check(`${name}: an easy set of 2 alone does not raise the next load`, few.load > 0 && few.load <= 80 && few.reps >= 3, few);
    // retest day
    await h.ev(`(async () => { settings.cgRT = true; await cgLoad(); })()`);
    const lvl = await h.ev(`compCard()`);
    check(`${name}: the levels card ${old ? "shows no attempts" : "keeps its attempts"}`, /Attempts:/.test(lvl) === !old && /cpa-att/.test(lvl) === !old && /Level key/.test(lvl));
    await h.ev('location.hash = "#progress/review"'); await h.page.waitForTimeout(900);
    const rv = await h.page.evaluate(() => (document.querySelector('#view .rix[data-ri="8"]') || {}).textContent || "");
    check(`${name}: Review ${old ? "has no lift goal" : "keeps the lift goals"}`, /of 70 kg/.test(rv) === !old, rv.slice(0, 200));
    check(`${name}: the saved meet is kept`, await h.ev("settings.pl.date") === pl.date);
    check(`${name}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
    // nothing logged: the box for a known max works by hand
    const e = await open({ ...at, mut: () => {}, settings: { ...st, pl: undefined } }); await e.page.waitForTimeout(500);
    const box = await e.page.$('#view [data-plf="start:squat"]'), et = await e.page.evaluate(() => document.querySelector("#view").textContent);
    check(`${name}: the max box is there${old ? ", closed, with no ask" : ""}`, !!box && (await box.isVisible()) === !old && (!old || !ASK.test(et)), et.slice(0, 400));
    if (old) { await e.page.click("#view details.more summary"); await box.fill("120"); await e.page.keyboard.press("Tab"); await e.page.waitForTimeout(400); }
    if (old) check(`${name}: a typed max still counts`, await e.ev("plData().squat.e1") === 120 && /Today's top set/.test(await e.page.evaluate(() => document.querySelector("#view").textContent)));
    await e.browser.close();
  }
  // the retest day: Romanian deadlift 3 x 9 at RIR 2 in weeks 1-4, so week 5 offers one
  const rm = D => { const L = { 1: 60, 2: 62.5, 3: 65, 4: 67.5 }; D.log.filter(r => r[26] === "Romanian deadlift" && L[r[0]]).forEach(v => fill(v, "Romanian deadlift", String(L[v[0]]), [["9", "2"], ["9", "2"], ["9", "2"]])); };
  for (const [name, s] of Object.entries(who)) {
    const h = await open({ now: "2027-01-13T09:00:00", hash: "#train", settings: { gymSkip: "2099-01-01", ...s }, mut: rm, token: true, ls: { "gl.gymAsk": "2027-01-13", "gl.gymH": { x: 1 } } });
    await h.ev(`(week = 5, day = "D3", curEx = 0, render())`); await h.page.waitForTimeout(700);
    const max = await h.page.$$eval('.tc[data-r] button.str', b => b.length), ramp = await h.ev(`wuRamp({ reps: "3-5" }).map(r => r[1])`);
    check(`${name}: the set rows ${name === "age 70" ? "have no Max button" : "keep the Max button"}`, (max > 0) === (name !== "age 70"), max);
    check(`${name}: warm-up reps`, ramp.join() === (name === "age 70" ? "5,3,3" : "5,3,2"), ramp);
    check(`${name}: ${name === "age 70" ? "no retest day" : "the retest day stays"}`, !!(await h.page.$(".cg-rt")) === (name !== "age 70")); await h.browser.close();
  }
})();
