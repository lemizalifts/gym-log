/* C2: cardio plan for Get fitter, Better cardio and Health (Conditioning 23.2-23.3), top of Plan > Cardio. */
const { open, check, lines } = require("../lib.js");
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const add = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
const cardio = (start, weeks) => { const out = []; weeks.forEach((w, k) => w.forEach(([o, t, m, e]) => out.push([add(start, k * 7 + o), t, String(m), e, "", "", "07:30"]))); return out; };
const NOW = "2027-01-27T18:00:00";
const run = async (goal, cplan, rows) => { const h = await open({ now: NOW, hash: "#plan/cardio", settings: Object.assign({ goals: [goal, "muscle"], age: "34" }, cplan ? { cplan } : {}), mut: D => { D.cardio = rows; } });
  await h.page.waitForTimeout(400); await lines(h); const o = await h.ev(`({ c: cardioPlan(), cp: settings.cplan, card: !!document.querySelector(".cpl"), kpi: [...document.querySelectorAll(".kpi")].map(k => k.innerText).join("|") })`); o.errs = h.errs; await h.browser.close(); return o; };
(async () => {
  const fit = [[[1, "Bike", 35, "mod"], [4, "Run", 30, "mod"]], [[1, "Bike", 40, "mod"], [3, "Run", 30, "mod"]], [[0, "Incline walk", 40, "easy"], [2, "Bike", 45, "mod"], [5, "Run", 30, "mod"]],
    [[1, "Bike", 45, "mod"], [4, "Run", 35, "mod"]], [[1, "Bike", 45, "mod"], [3, "Run", 40, "mod"], [5, "Rower", 20, "mod"]], [[0, "Bike", 45, "mod"]]];
  let a = await run("fitness", { start: "2026-12-21", goal: "fitness", novice: false }, cardio("2026-12-21", fit));
  check("Get fitter week 6: target climbed 60 -> 90 (+15 after 3 of 4 weeks, every 4th week holds)", a.card && a.c.wk === 6 && a.c.lvl === 90 && a.c.cur.min === 45, a.c);
  check("next week goes up to 105 (3 of the last 4 weeks on target)", a.c.next === 105 && a.c.hit === 3, a.c);
  check("no hard sessions before the minutes reach 150", !a.c.hardOn, a.c);
  check("fitness test in 1 week (every 6 weeks)", a.c.testIn === 1, a.c);
  check("the KPI shows this week's target, not /150", /45\/90/.test(a.kpi.replace(/\s/g, "")), a.kpi);
  check("no errors", !a.errs.length, a.errs.slice(0, 2));
  a = await run("cardio", { start: "2026-10-05", goal: "cardio", novice: false }, cardio("2026-10-05", [...Array(16)].map(() => [[0, "Run", 60, "mod"], [1, "Bike", 60, "mod"], [3, "Run", 70, "mod"], [5, "Bike", 60, "mod"]]).concat([[[0, "Run", 40, "hard"], [1, "Bike", 60, "mod"]]])));
  check("Better cardio week 17: target 240 reached, 2 hard sessions in the plan", a.c.lvl === 240 && a.c.hardOn && a.c.hardN === 2 && a.c.cur.hard === 1, a.c);
  a = await run("health", { start: "2027-01-18", goal: "health", novice: true }, cardio("2027-01-18", [[[0, "Incline walk", 20, "easy"], [2, "Incline walk", 25, "easy"], [4, "Bike", 20, "easy"]], [[0, "Incline walk", 25, "easy"]]]));
  check("Health, new to cardio: Easy minutes count in full, no test, no hard sessions", a.c.lvl === 60 && a.c.cur.min === 25 && a.c.testIn == null && !a.c.P.hard, a.c);
  a = await run("health", { start: "2027-01-18", goal: "health", novice: false }, cardio("2027-01-18", [[], [[0, "Incline walk", 40, "easy"]]]));
  check("not new to cardio: Easy minutes count half", a.c.cur.min === 20, a.c);
  a = await run("fitness", null, []);
  check("first visit: the plan starts this Monday, new to cardio when no sessions", a.cp && a.cp.start === "2027-01-25" && a.cp.goal === "fitness" && a.cp.novice === true && a.c.wk === 1 && a.c.lvl === 60, a.cp);
  a = await run("cardio", { start: "2026-12-21", goal: "fitness", novice: false }, cardio("2026-12-21", fit));
  check("a new first goal starts the plan again", a.cp.goal === "cardio" && a.cp.start === "2027-01-25" && a.cp.novice === false && a.c.lvl === 90, a.cp);
  a = await run("muscle", null, cardio("2026-12-21", fit));
  check("Build muscle: no plan card, KPI stays /150, nothing stored", !a.card && !a.c && !a.cp && /\/150/.test(a.kpi), a.kpi);
  check("no errors", !a.errs.length, a.errs.slice(0, 2));
})();
