// Kyle 19 Dec 19:29: a person picks all 7 days, then "I have my own plan", then brings in a 7-day plan. The app places up to 6 sessions
// (one rest day, Hypertrophy 1.6), so setup says so, and the import screen offers to fit the plan into 6 days instead of a dead end.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend").opt;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const PLAN = { weeks: [1, 2, 3, 4].map(w => ({ sessions: DAYS.map((d, i) => ({ name: d + " day", ex: [["Bench press", "Back squat", "Barbell row", "Romanian deadlift", "DB shoulder press", "Leg extension", "Cable curl"][i], "Lateral raises", i === 6 ? null : "Calf raise"].filter(Boolean).map(name => ({ name, sets: 3, reps: "8-10", rir: 2 })) })) })) };
(async () => {
  // setup: 7 days and own plan says what happens
  let h = await open(Object.assign({}, nf));
  await h.ev(`Object.assign(ob, { name: "Sam", gender: "male", age: 24, goals: ["muscle"], exp: "1to3", wdays: [0, 1, 2, 3, 4, 5, 6], mins: 60 }); ob.step = OB.indexOf("split"); obShow(true); 1`); await h.page.waitForTimeout(700);
  const t7 = await h.ev(`document.querySelector('[data-split="own"]').textContent`);
  await h.ev(`ob.wdays = [0, 2, 4]; obShow(true); 1`); await h.page.waitForTimeout(500);
  const t3 = await h.ev(`document.querySelector('[data-split="own"]').textContent`);
  check("setup, 7 days: I have my own plan says the app plans up to 6 sessions and 1 rest day", /up to 6 sessions a week and keeps 1 rest day/.test(t7), t7);
  check("setup, 3 days: no such line", !/6 sessions/.test(t3), t3);
  check("setup: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // import: a 7-day plan, all 7 days picked
  h = await open(Object.assign({}, nf, { ls: { "gl.onboarded": true }, settings: Object.assign({}, nf.settings, { ageOk: { band: "adult" }, name: "Sam", goals: ["muscle"], wdays: [0, 1, 2, 3, 4, 5, 6] }) }));
  await h.ev(`imp = { plan: ${JSON.stringify(PLAN)}, msg: "", src: "your sheet" }; location.hash = "#plan/import"; 1`); await h.page.waitForTimeout(700);
  const s1 = await h.ev(`({ err: (document.querySelector("#view .msg.warn") || {}).textContent || "", fold: !!document.querySelector("[data-act=impfold]"), use: !!document.querySelector("[data-act=impuse]") })`);
  check("import, 7 sessions: the reason shows, with a Fit it into 6 days button and no Use button", /up to 6 sessions/.test(s1.err) && s1.fold && !s1.use, s1);
  await h.page.click("[data-act=impfold]"); await h.page.waitForTimeout(500);
  const s2 = await h.ev(`(() => { const sum = p => p.weeks.map(W => W.sessions.reduce((a, s) => a + s.ex.reduce((b, x) => b + x.sets, 0), 0));
    return { n: imp.plan.weeks.map(W => W.sessions.length), sets: sum(imp.plan), was: sum(${JSON.stringify(PLAN)}), names: imp.plan.weeks[0].sessions.map(s => s.name),
      use: !!document.querySelector("[data-act=impuse]"), err: !!document.querySelector("#view .msg.warn") }; })()`);
  check("after Fit: every week has 6 sessions", s2.n.every(x => x === 6), s2.n);
  check("after Fit: the weekly sets are the same as the plan's", s2.sets.join() === s2.was.join(), [s2.sets, s2.was]);
  check("after Fit: Sunday's exercises join the day with the fewest exercises (all have 3, so Monday)", s2.names[0] === "Mon day + Sun day", s2.names);
  check("after Fit: Use this plan shows and the warning is gone", s2.use && !s2.err, s2);
  const m = await h.ev(`(() => { const x = (n, s) => ({ name: n, sets: s, reps: "10", rir: 2 }), p = planFold({ weeks: [{ sessions: [{ name: "A", ex: [x("Lateral raises", 2)] }, { name: "B", ex: [x("Lateral raises", 2), x("Cable curl", 3)] }] }] }, 1);
    return p.weeks[0].sessions[0].ex.map(e => e.name + " " + e.sets).join(", "); })()`);
  check("the same lift on both days becomes one row with the sets added", m === "Lateral raises 4, Cable curl 3", m);
  // the fitted plan goes in with the app's own writePlan: 6 sessions on 6 days, one rest day
  const r = await h.ev(`(async () => { const real = api; api = async (m) => { if (m === "GET") throw { code: "offline" }; return {}; };
    let e = ""; try { await writePlan(imp.plan); } catch (x) { e = x.msg || x.code || String(x); } finally { api = real; }
    return { e, to: (trainOrder() || []).length, chk: planCheck(imp.plan).err || "" }; })()`);
  check("the fitted plan passes the plan check and the week has 6 training days", !r.chk && r.to === 6 && (!r.e || r.e === "offline"), r);
  check("import: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
