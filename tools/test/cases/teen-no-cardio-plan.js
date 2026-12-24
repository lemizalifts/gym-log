// Rulebook G2 (Conditioning 19.11, 23.7): ages 13 to 17 get no cardio, running or conditioning plan, no interval track, no fitness test or score.
// The cardio log stays: a teen can still log, and nothing that was logged is changed. An adult, and a person whose age is not known, keep the plan.
const { open, check, lines } = require("../lib.js");
const teen = { dob: "2011-06-01", ageOk: { band: "teen", guardian: true } }, NOW = "2027-01-27T18:00:00";
const RUN = [["2027-01-18", "Run", "30", "mod", "", "", "07:30"], ["2027-01-25", "Bike", "40", "hard", "", "", "07:30"]];
const iron = { ttIron: { set: 1, prio: "lift", days: 5, longDay: 5, run30: "yes", race: { dist: "10k", d: "2027-02-20", goal: 0 }, start: "2026-12-14" } }, grind = { ttGrind: { set: 1, days: 3, mins: 30, eq: ["db"], pull: "1-4", start: "2026-11-09" } };
const PLAN = /min this week|Your cardio plan|cardio plan has|Hard sessions|Fitness test (?:This week|In \d)|Add a cardio plan|\/150|Your sport plan|all-out|Cardio planned|Sport or game session|Sprints|Run: |Conditioning \d+ min|Cardio, 20 min/i;
(async () => {
  const cases = [["Better cardio", { goals: ["cardio"], styles: ["engine"], cardioPlan: true }], ["Get fitter", { goals: ["fitness", "muscle"], styles: ["pump"] }], ["Sport", { goals: ["sport"], styles: ["pump"] }],
    ["Hybrid", { goals: ["muscle"], styles: ["iron"], cardioPlan: true, ...iron }], ["Conditioning", { goals: ["muscle"], styles: ["grind"], cardioPlan: true, ...grind }]];
  await Promise.all([["teen", teen], ["adult", { dob: "1995-06-01" }], ["age not known", {}]].map(async ([who, age]) => {
    for (const [name, s] of cases) {
      const h = await open({ now: NOW, hash: "#plan/cardio", settings: { ...age, ...s, cplan: { start: "2026-12-21", goal: name === "Better cardio" ? "cardio" : "fitness", novice: false } }, mut: D => { D.cardio = RUN.map(r => r.slice()); } });
      const see = async (hash, mode) => { await h.ev(`(settings.trMode = ${JSON.stringify(mode || "lift")}, location.hash = ${JSON.stringify(hash)}, render(), 1)`); await h.page.waitForTimeout(700); await lines(h); return h.page.evaluate(() => (document.querySelector("#top").innerText + " " + document.querySelector("#view").innerText).replace(/\s+/g, " ")); };
      const t = { "Plan › Cardio": await see("#plan/cardio"), "Train › Cardio": await see("#train", "cardio"), "Plan › Week": await see("#plan/week"), "Progress › Cardio": await see("#progress/cardio"), Today: await see("#today") };
      if (name === "Hybrid" || name === "Conditioning") t["Train › " + name] = await see("#train", name === "Hybrid" ? "iron" : "grind");
      const hit = Object.entries(t).map(([k, v]) => [k, (v.match(PLAN) || [])[0]]).filter(x => x[1]);
      if (who === "teen") {
        check(`teen, ${name}: no screen shows a plan, a test or a target`, !hit.length, hit);
        check(`teen, ${name}: the log form and the logged sessions are still there`, /Quick log|Today I did/i.test(t["Plan › Cardio"]) && /Bike · 40 min/.test(t["Plan › Cardio"]) && await h.ev("JSON.stringify(D.cardio)") === JSON.stringify(RUN));
        check(`teen, ${name}: the saved plan start is not touched, so the plan comes back at 18`, await h.ev(`(p => (settings.dob = "2009-01-20", render(), !p && settings.cplan.start === "2026-12-21"))(cardioPlan())`) && (name === "Sport" || await h.ev("!!cardioPlan()")));
        if (t["Train › " + name]) check(`teen: Train › ${name} says why, and opens the log`, /plans start at 18/i.test(t["Train › " + name]) && /Open your cardio log/i.test(t["Train › " + name]), t["Train › " + name].slice(0, 200));
      } else check(`${who}, ${name}: the plan is shown as before`, hit.length > 0, hit);
      if (name === "Hybrid") check(`${who}: the saved race date ${who === "teen" ? "does not show, and is kept" : "shows"} on Plan › Week`, /Your race/.test(t["Plan › Week"]) === (who !== "teen") && await h.ev("settings.ttIron.race.d") === "2027-02-20");
      check(`${who}, ${name}: no page errors`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
    }
  }));

  // Sport and Mobility together: the sport plan goes under 18, the mobility holds stay
  for (const [who, age] of [["teen", teen], ["adult", { dob: "1995-06-01" }]]) {
    const h = await open({ now: NOW, hash: "#plan/cardio", settings: { ...age, goals: ["sport", "mobility"] } }), see = async p => { await h.ev(`(location.hash = "#plan/${p}", render(), 1)`); await h.page.waitForTimeout(700); await lines(h); return h.page.evaluate(() => document.querySelector("#view").innerText); };
    const c = await see("cardio"), w = await see("week"), t = who === "teen";
    check(`${who}, Sport and Mobility: Plan › Cardio shows the ${t ? "mobility" : "sport"} plan`, /Your mobility plan/i.test(c) === t && /Your sport plan/i.test(c) === !t, c.slice(0, 200));
    check(`${who}, Sport and Mobility: Plan › Week ${t ? "plans the mobility holds and no sport session" : "is as before"}`, /Mobility holds/i.test(w) === t && !(t && /Sport or game session|Sprints|Cardio, 20 min/i.test(w)), w.slice(0, 300));
    check(`${who}, Sport and Mobility: no page errors`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
  // missions, the finisher and setup
  for (const [who, age, on] of [["teen", teen, false], ["adult", { dob: "1995-06-01" }, true]]) {
    const h = await open({ now: NOW, settings: { ...age, goals: ["cardio"] } });
    check(`${who}: the 150-minute and hard-session missions are ${on ? "" : "not "}offered`, await h.ev(`rvOk("cardio") === ${on} && rvOk("hiit") === ${on} && rvOk("wake")`));
    await h.browser.close();
  }
  for (const vp of [undefined, [1400, 900]]) {
    const pc = !!vp, h = await open({ ls: { "gl.onboarded": false }, vp }); await h.page.waitForTimeout(600);
    const at = async (step, age) => { await h.ev(`(ob.age = ${age}, ob.goals = ["fitness"], ob.styles = [], delete ob.styAuto, ob.cardio = null, ob.dir = 1, ob.step = OB.indexOf("${step}"), obShow(), 1)`); await h.page.waitForTimeout(600); return h.page.evaluate(() => (document.querySelector(".obpage:last-child, #onboard") || document.body).innerText.replace(/\s+/g, " ")); };
    if (!pc) {
      const st = await at("style", 15), cd = await at("cardio", 15), st2 = await at("style", 30), cd2 = await at("cardio", 30);
      check("setup at 15: no Cardio, Hybrid or Conditioning style, and no cardio plan page", !/Hybrid|Conditioning|HIIT/.test(st) && /Calisthenics/.test(st) && !/min, building|Every 6 weeks|Add the cardio plan/i.test(cd) && /before you are 18/.test(cd), [st.slice(0, 200), cd.slice(0, 200)]);
      check("setup at 30: all six styles and the plan offer", /Hybrid/.test(st2) && /Conditioning/.test(st2) && /Add the cardio plan/i.test(cd2), cd2.slice(0, 200));
    }
    check(`no page errors in setup (${pc ? "PC" : "phone"})`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
})();
