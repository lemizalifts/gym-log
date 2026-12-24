// QA round 2, food targets from setup: the training burn counts the sessions the plan has (Full body x3 = 3, even with
// 7 days offered), and a target held up by the lowest target the app sets says so instead of claiming a 15% cut.
const { open } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const SEVEN = { weight: "75", height: "175", age: 22, gender: "female", activity: "desk", days: 7, wdays: [0, 1, 2, 3, 4, 5, 6], split: "fb3", mins: 90, exp: "start", goals: ["fitness"], nutri: "auto" };
const OLD = { weight: "57", height: "150", age: 90, gender: "female", activity: "desk", days: 1, wdays: [0], split: "fb1", mins: 45, exp: "start", goals: ["fatloss"], nutri: "auto" };
const meText = async s => {
  const h = await open({ hash: "#me/targets", settings: s }); await h.page.waitForTimeout(500);
  const n = await h.ev("(n => ({ train: n.train, maint: n.maint, kcal: n.kcal }))(nutriPlan())");
  const t = await h.page.evaluate(() => document.body.textContent.replace(/\s+/g, " "));
  await h.browser.close(); return { n, t };
};
const pcFood = async o => {   // the PC Done page, drawn by obpc.js from these answers
  const h = await open(Object.assign({}, nf.opt, { vp: [1440, 900] }));
  await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  await h.ev(`(() => { Object.assign(ob, ${JSON.stringify(o)}); ob.pc = 10; obpApi.obpShow(true); })()`); await h.page.waitForTimeout(400);
  const t = await h.page.evaluate(() => [...document.querySelectorAll("#onboard .op-page:not(.leaving) .op-why")].map(e => e.textContent).join(" | "));
  const e = h.errs.slice(); await h.browser.close(); return { t, e };
};
(async () => {
  // 1. 7 days offered, Full body x3 picked, 90 min, 75 kg: training burn for 3 sessions = 75% of 2.5 x 75 x 3 x 1.5 / 7 = 90 kcal a day
  let r = await meText(SEVEN);
  ok(r.n.train === 90, `Me: training burn counts the plan's 3 sessions, not 7 days offered (${r.n.train} kcal a day, want 90)`);
  ok(r.t.includes("+ 90 kcal a day for training"), "Me > Targets says + 90 kcal a day for training");
  let p = await pcFood({ name: "Sam", gender: "female", age: 22, hcm: 175, wkg: 75, act: "desk", goals: ["fitness"], exp: "start", wdays: [0, 1, 2, 3, 4, 5, 6], days: 7, mins: 90, split: "fb3", start: "2026-12-14" });
  ok(/plus 90 kcal a day for 3 sessions of 90 min/.test(p.t), "PC Done: plus 90 kcal a day for 3 sessions of 90 min  [" + (p.t.match(/plus [^,]+/) || [""])[0] + "]");
  ok(!p.e.length, "no page errors " + p.e.join(" | "));
  // 2. 90-year-old woman, 150 cm, 57 kg (BMI 25.3, so a deficit is allowed from 60), Lose fat: 15% under maintenance is under 1,500 kcal, so the floor sets the target
  r = await meText(OLD);
  ok(r.n.kcal === 1500 && r.n.maint < 1500, `target ${r.n.kcal} kcal is the floor, over maintenance ${r.n.maint}`);
  ok(r.t.includes("The lowest target the app sets is 1500 kcal, so your target is 1500 kcal. That is close to what you burn or above it"), "Me > Targets says the target is the lowest the app sets");
  ok(!/15% under maintenance \(-15%\)\./.test(r.t), "Me > Targets does not say the target is 15% under maintenance");
  p = await pcFood({ name: "Edna", gender: "female", age: 90, hcm: 150, wkg: 57, act: "desk", goals: ["fatloss"], exp: "start", wdays: [0], days: 1, mins: 45, split: "fb1", start: "2026-12-14" });
  ok(p.t.includes("The lowest target the app sets is 1,500 kcal, so your target is 1,500 kcal. That is close to what you burn or above it"), "PC Done: the target is the lowest the app sets");
  ok(!/\(−15%\), so your target/.test(p.t), "PC Done: does not claim a 15% cut gives 1,500 kcal  [" + (p.t.match(/Lose fat[^.]+\./) || [""])[0] + "]");
  ok(!p.e.length, "no page errors " + p.e.join(" | "));
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.log("CRASH", e.stack); process.exit(1); });
