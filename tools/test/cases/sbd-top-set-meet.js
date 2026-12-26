/* #692: with a meet date, Progress › SBD "Today's top set" opened on a calculator set (135 × 3 from a 150 bench) while the
   road card and Train gave the meet plan's set of this week (120 × 3, 4 sets). The card now opens with the plan's set
   (plThisWk); a tap on other reps or reps left in the tank gives the calculator with a line that it is not the planned set.
   No meet date, or under 18: the calculator as before. */
const { open, check } = require("../lib.js");
const NOW = "2026-12-22T16:00:00", LS = { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.privacySeen": "2099-01-01" };
const SET = x => Object.assign({ styles: ["power"], exp: "3plus", gymSkip: "2099-01-01", pl: { date: "", name: "", goal: {}, start: { squat: 170, bench: 150, deadlift: 240 } } }, x);
const inDays = n => `isoDay(addD(today0(), ${n}))`;
// the top-set card: big number, unit line, note lines; and what the plan and the calculator give
const CARD = `(() => { const s = [...document.querySelectorAll("#view .plx")].find(x => /^Today's top set/.test((x.querySelector("h2") || {}).textContent || "")); return s ? { big: s.querySelector(".plbig").textContent.trim(), unit: s.querySelector(".plunit").textContent.trim(), text: s.textContent } : null; })()`;
// the plan's set of this week: plThisWk, as Train › Strength lays it out (strDay) when the Strength tab is on; a rest week keeps plThisWk's set
const PLAN = `(() => { const o = sbdNow().bench, m = plMeet(), w = m && plThisWk(o, Math.min(24, m.weeks)); if (!w) return null; const r = (strShown() ? strOfWeek("bench") : [])[0] || [], P = strShown() && strDay(w, num(r[3]) || o.e1, r[4]), a = P && P.sets[0]; return a ? [a[1], a[2], P.sets.length] : [w.kg, w.reps, w.sets]; })()`;
const CALC = `(() => { const o = sbdNow().bench, [r, q] = plTop(); return [plN25(plLoadFor(o, o.e1, r, 10 - q)), r]; })()`;
const ROAD = `document.querySelector("#view .plroad .plbox").textContent.replace(/\\s+/g, " ")`;
(async () => {
  const end = async h => { check("no page errors", !h.errs.length, h.errs); await h.browser.close(); };
  for (const [vp, nm] of [[[1280, 900], "PC"], [[390, 844], "phone"]]) {
    const h = await open({ now: NOW, hash: "#progress/pl", vp, ls: LS, settings: SET({}) }); await h.page.waitForTimeout(900);
    const at = async d => { await h.ev(`(settings.pl.date = ${d === null ? '""' : inDays(d)}, plLift = "bench", render(), 1)`); await h.page.waitForTimeout(150); return [await h.ev(CARD), await h.ev(PLAN), await h.ev(CALC)]; };
    // no meet: the calculator, no note
    let [c, p, k] = await at(null);
    check(`${nm}: no meet date, the card is the calculator set`, p === null && c.big === String(k[0]) && c.unit === `kg × ${k[1]}` && !/planned set/i.test(c.text), [c && c.big, c && c.unit, k]);
    for (const d of [50, 14, 2]) {
      [c, p, k] = await at(d);
      const same = c && p && c.big === String(p[0]) && c.unit === `kg × ${p[1]}, ${p[2]} set${p[2] > 1 ? "s" : ""}`;
      check(`${nm}: meet in ${d} days, the card opens with the plan's set of this week`, same && !/not your planned set/i.test(c.text), [c && c.big, c && c.unit, p, k]);
      if (d === 50) { const road = await h.ev(ROAD); check(`${nm}: meet in 50 days, the card and the road card's week 1 give the same set`, road.includes(`${c.big} kg × ${p[1]}`) && road.includes(`${p[2]} sets`), [road, c.big]); }
    }
    // deload week: the plan's deload set
    await h.ev("(settings.deloadW = [0, 1, 2, 3, 4], 1)"); [c, p, k] = await at(50);
    check(`${nm}: deload week, the card gives the plan's lighter set`, c.big === String(p[0]) && p[0] === 120 && c.unit === `kg × ${p[1]}, ${p[2]} set${p[2] > 1 ? "s" : ""}`, [c.big, c.unit, p]);
    await h.ev("(settings.deloadW = [], 1)"); [c, p] = await at(50);
    // a tap on 5 reps: the calculator and the line
    await h.page.evaluate(() => document.querySelector('#view [data-pl="reps"][data-v="5"]').click()); await h.page.waitForTimeout(150);
    c = await h.ev(CARD); k = await h.ev(CALC);
    check(`${nm}: a tap on 5 reps gives the calculator set and says it is not this week's planned set`, k[1] === 5 && c.big === String(k[0]) && c.unit === "kg × 5" && /not your planned set/i.test(c.text), [c.big, c.unit, k, c.text.slice(-200)]);
    await h.page.evaluate(() => document.querySelector('#view [data-pl="rpe"][data-v="9"]').click()); await h.page.waitForTimeout(150);
    c = await h.ev(CARD); k = await h.ev(CALC);
    check(`${nm}: a tap on 1 rep left works as the calculator`, c.big === String(k[0]) && /not your planned set/i.test(c.text), [c.big, k]);
    check(`${nm}: the plan of Train does not change after the taps`, JSON.stringify(await h.ev(PLAN)) === JSON.stringify(p), [await h.ev(PLAN), p]);
    // a fast double tap on the same chip
    await h.page.evaluate(() => { const b = () => document.querySelector('#view [data-pl="reps"][data-v="3"]'); b().click(); b().click(); }); await h.page.waitForTimeout(150);
    c = await h.ev(CARD); k = await h.ev(CALC);
    check(`${nm}: a double tap on 3 reps gives one calculator set`, k[1] === 3 && c.big === String(k[0]) && c.unit === "kg × 3", [c.big, c.unit, k]);
    await end(h);
  }
  // no signal: the page is already open, the phone goes offline, then the meet date and a tap
  { const h = await open({ now: NOW, hash: "#progress/pl", vp: [390, 844], ls: LS, settings: SET({}) }); await h.page.waitForTimeout(900); await h.page.context().setOffline(true);
    await h.ev(`(settings.pl.date = ${inDays(50)}, render(), 1)`); await h.page.waitForTimeout(150); let c = await h.ev(CARD); const p = await h.ev(PLAN);
    check("no signal: the card opens with the plan's set", c.big === String(p[0]) && c.unit.startsWith(`kg × ${p[1]}, `), [c.big, c.unit, p]);
    await h.page.evaluate(() => document.querySelector('#view [data-pl="reps"][data-v="5"]').click()); await h.page.waitForTimeout(150); c = await h.ev(CARD); const k = await h.ev(CALC);
    check("no signal: a tap on 5 reps gives the calculator and the line", c.big === String(k[0]) && /not your planned set/i.test(c.text), [c.big, k]); await end(h); }
  // under 18 with a saved date, and the Strength tab: no meet plan here, the calculator as before
  { const h = await open({ now: NOW, hash: "#progress/pl", vp: [1280, 900], ls: LS, settings: SET({ age: 15, pl: Object.assign(SET().pl, { date: "2027-02-10" }) }) }); await h.page.waitForTimeout(900);
    const c = await h.ev(CARD), k = await h.ev(CALC);
    check("age 15 with a saved date: the calculator set, no note", c.big === String(k[0]) && c.unit === `kg × ${k[1]}` && !/planned set/i.test(c.text), [c.big, c.unit, k]); await end(h); }
  { const h = await open({ now: NOW, hash: "#progress/pl", vp: [1280, 900], ls: LS, settings: SET({ goals: ["muscle"], trMode: "str", pl: Object.assign(SET().pl, { date: "2027-02-10" }) }) }); await h.page.waitForTimeout(900);
    const c = await h.ev(CARD), now = await h.page.evaluate(() => document.querySelector(".plhome .plnow b").textContent.replace(/\s+/g, " "));
    check("Strength mode with a meet: the card gives the same set as This week (Train › Strength)", !!c && now.includes(`${c.big} × ${c.unit.match(/× (\d+)/)[1]}`), [c && c.big, c && c.unit, now]); await end(h); }
})();
