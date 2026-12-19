// Under-18 food targets (Fuel 24A.19 Grade B, 1.5 Grade C): no deficit target, maintenance or surplus; protein from food
// 1.2-1.6 g/kg (24A.19, 4.12). Same numbers in Me > Targets, the phone setup and the PC setup; an age changed later in Me counts.
const { open } = require("../lib.js");
const { PROFILES, onboard } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const RULE = "Under 18, the app sets your target at maintenance because you are still growing.";
const base = { weight: "60", height: "168", gender: "male", activity: "some", days: 3, mins: 60, exp: "1to3", nutri: "auto" };
const m10 = v => Math.round(v / 10) * 10;
const me = async (s, fn) => {
  const h = await open({ hash: "#me/targets", settings: Object.assign({}, base, s) }); await h.page.waitForTimeout(500);
  if (fn) await fn(h);
  const n = await h.ev("(n => ({ kcal: n.kcal, maint: n.maint, adj: n.adj, pPer: n.pPer, prot: n.prot, kg: n.kg }))(nutriPlan())");
  const t = await h.page.evaluate(() => document.body.textContent.replace(/\s+/g, " "));
  const e = h.errs.slice(); await h.browser.close(); return { n, t, e };
};
(async () => {
  for (const age of [13, 15, 17, 18]) for (const goals of [["fatloss"], ["muscle"], ["fatloss", "muscle"]]) {
    const r = await me({ age: String(age), goals }), g = goals.join("+"), teen = age < 18;
    if (goals.length === 1 && goals[0] === "muscle") ok(r.n.adj > 0 && r.n.kcal > r.n.maint, `age ${age} ${g}: a small surplus stays (${r.n.kcal} over ${r.n.maint})`);
    else if (teen) ok(r.n.adj === 0 && r.n.kcal === m10(r.n.maint), `age ${age} ${g}: target at maintenance (${r.n.kcal} kcal, maintenance ${r.n.maint}, adj ${r.n.adj})`);
    else ok(r.n.kcal < r.n.maint, `age ${age} ${g}: adult deficit stays (${r.n.kcal} under ${r.n.maint})`);
    if (teen) ok(r.n.pPer >= 1.2 && r.n.pPer <= 1.6, `age ${age} ${g}: protein ${r.n.pPer} g/kg is within 1.2-1.6`);
    else ok(r.n.pPer > 1.6, `age ${age} ${g}: adult protein stays (${r.n.pPer} g/kg)`);
    if (teen && goals.includes("fatloss")) ok(r.t.includes(RULE), `age ${age} ${g}: Me > Targets states the under-18 rule`);
    if (!teen) ok(!r.t.includes(RULE), `age ${age} ${g}: no under-18 line for an adult`);
    ok(!r.e.length, `age ${age} ${g}: no page errors ${r.e.join(" | ")}`);
  }
  // the − button cannot push an under-18 target under maintenance
  let r = await me({ age: "15", goals: ["muscle"], kcalAdj: -600 });
  ok(r.n.kcal >= m10(r.n.maint), `age 15, −600 kcal by hand: target ${r.n.kcal} not under maintenance ${r.n.maint}`);
  // age changed later in Me: 25 → 16
  r = await me({ age: "25", goals: ["fatloss"] }, async h => { await h.page.evaluate(() => { const e = document.getElementById("pAge"); e.value = "16"; e.dispatchEvent(new Event("change", { bubbles: true })); }); await h.page.waitForTimeout(400); });
  ok(r.n.adj === 0 && r.n.kcal === m10(r.n.maint), `age changed to 16 in Me: target at maintenance (${r.n.kcal}, maintenance ${r.n.maint})`);
  ok(r.t.includes(RULE), "age changed to 16 in Me: the rule shows");
  // phone setup
  let h = await open(Object.assign({}, nf.opt)); await onboard(h, { age: 15, guard: true, goals: ["fatloss"], wkg: 60, hcm: 168 });
  let n = await h.ev("(n => n && ({ kcal: n.kcal, maint: n.maint, adj: n.adj, pPer: n.pPer, age: settings.age }))(nutriPlan())");
  ok(n && n.age === 15 && n.adj === 0 && n.kcal === m10(n.maint) && n.pPer <= 1.6, "phone setup, age 15 Lose fat: target at maintenance " + JSON.stringify(n));
  ok(!h.errs.length, "phone setup: no page errors " + h.errs.slice(0, 2).join(" | ")); await h.browser.close();
  // PC setup Done page
  h = await open(Object.assign({}, nf.opt, { vp: [1440, 900] }));
  await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  for (const age of [15, 18]) {
    await h.ev(`(() => { Object.assign(ob, ${JSON.stringify({ name: "Sam", gender: "male", age, guard: true, hcm: 168, wkg: 60, act: "some", goals: ["fatloss"], exp: "1to3", wdays: [0, 2, 4], mins: 60, split: "fb3", start: "2026-12-14" })}); ob.pc = 10; obpApi.obpShow(true); })()`); await h.page.waitForTimeout(400);
    const t = await h.page.evaluate(() => [...document.querySelectorAll("#onboard .op-page:not(.leaving) .op-why")].map(e => e.textContent).join(" | "));
    const p = await h.ev("(p => ({ kcal: p.kcal, maint: p.maint }))(obpApi.obpNutri())");
    if (age < 18) ok(p.kcal === m10(p.maint) && t.includes(RULE), `PC setup age 15 Lose fat: maintenance ${p.kcal} and the rule shows`);
    else ok(p.kcal < p.maint && !t.includes(RULE), `PC setup age 18 Lose fat: adult deficit ${p.kcal} under ${p.maint}`);
  }
  ok(!h.errs.length, "PC setup: no page errors " + h.errs.slice(0, 2).join(" | ")); await h.browser.close();
  process.exitCode = fail ? 1 : 0;
})().catch(e => { console.log("CRASH", e.stack); process.exit(1); });
