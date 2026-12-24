/* The block builder follows the muscle ranking from setup (testers 19 Dec: Glutes first gave no glute exercise; Abs first
   was dropped). Rules (Hypertrophy 2026.1 §1.1, §1.6, §2.10, §7.3): each top-3 muscle gets a direct exercise and at least the
   weekly sets planned for any muscle ranked below it, and its exercises come first in a session. Sets a lower muscle gets from
   other muscles' lifts (squats for Quads also train Glutes) are left out of that comparison (§1.1, §7.3). */
const { open, check } = require("../lib.js");
const { PROFILES, onboard } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend");
// plan facts: top-3 ranking used, weekly sets, direct exercises (the muscle is the exercise's main muscle), session order
const facts = (h, opt) => h.ev(`(() => { const o = Object.assign(pbDefaults(), ${JSON.stringify(opt || {})}), p = pbBuild(o), gs = Object.keys(PB_GROUPS);
  const cred = n => ([...libList(), ...CAT].find(e => e.name === n) || {}).cred || [];
  const main = n => gs.reduce((m, g) => pbGcred(cred(n), g) > pbGcred(cred(n), m) ? g : m, "Abs");
  const top = pbPri(o.pri).slice(0, 3), rk = g => top.includes(g) ? top.indexOf(g) : 3;
  return { top, tot: Object.fromEntries(gs.map(g => [g, Math.round(p.tot[g])])), direct: top.filter(g => p.ses.some(s => s.ex.some(x => x.group === g && main(x.name) === g))),
    low: top.map((g, i) => [g, gs.filter(h => rk(h) > i).find(h => Math.round(p.ses.reduce((a, s) => a + s.ex.filter(x => x.group === h).reduce((b, x) => b + x.peak * pbGcred(x.cred, h), 0), 0)) > Math.round(p.tot[g]))]).filter(([, h]) => h),
    // Kyle 19 Dec 18:16: squats and hinges are glute prime movers (Hypertrophy 1.2; Equipment 9.5, Plotkin 2023), so on a glutes-first plan they rank with Glutes
    first: p.ses.map(s => s.ex[0] && (x => x.comp && pbGcred(x.cred, "Glutes") >= 1 && top.includes("Glutes") ? "Glutes" : main(x.name))(s.ex[0])),
    order: p.ses.every(s => s.ex.every((x, k) => { const r = y => y.comp && pbGcred(y.cred, "Glutes") >= 1 ? Math.min(rk(y.group), rk("Glutes")) : rk(y.group); return !k || r(s.ex[k - 1]) <= r(x); })), days: p.ses.length, names: p.ses.map(s => s.ex.map(x => x.name)) }; })()`);
const rules = (tag, f, top) => {
  check(`${tag}: the top 3 is ${top.join(", ")}`, f.top.join() === top.join(), f.top);
  check(`${tag}: each top-3 muscle has a direct exercise`, f.direct.length === top.length, f.direct);
  check(`${tag}: each top-3 muscle has at least the weekly sets of every muscle ranked below it`, !f.low.length, { low: f.low, tot: f.tot });
  check(`${tag}: higher-ranked muscles come first in each session`, f.order, f.names);
};
(async () => {
  // 1. tester: a woman who ranks Glutes first in setup, 3 full-body days
  let h = await open(Object.assign({}, nf.opt));
  await onboard(h, { gender: "female", focus: "lower", prio: ["Glutes", "Quads", "Hamstrings", "Back", "Shoulders", "Chest", "Calves", "Abs", "Triceps", "Biceps"], exp: "1to3", wdays: [0, 2, 4], split: "fb3" });
  await h.page.waitForTimeout(3600);
  check("setup hands the ranking to the builder", JSON.stringify(await h.ev("pbDefaults().pri")) === '["Glutes","Quads","Hamstrings"]', await h.ev("pbDefaults().pri"));
  let f = await facts(h); rules("female, Glutes first, 3 days", f, ["Glutes", "Quads", "Hamstrings"]);
  await h.page.evaluate(() => document.querySelector("[data-act=pbedit].btn")?.click()); await h.page.waitForTimeout(400);
  const chips = await h.page.evaluate(() => [...document.querySelectorAll('[data-pb="pri"] button')].map(b => b.textContent));
  check("the builder lists all 10 muscles, ranked ones numbered", chips.length === 10 && chips.includes("1. Glutes") && chips.includes("2. Quads") && chips.includes("Abs"), chips);
  check("female, Glutes first: a glute lift (a squat or hinge counts, Hypertrophy 1.2) opens a session", f.first.includes("Glutes"), f.names.map(s => s[0]));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 2. tester: Abs ranked first in setup, 4 days
  h = await open(Object.assign({}, nf.opt));
  await onboard(h, { gender: "male", focus: "own", prio: ["Abs", "Chest", "Back", "Shoulders", "Quads", "Glutes", "Hamstrings", "Biceps", "Triceps", "Calves"], exp: "3plus", wdays: [0, 1, 3, 4], split: "ul4", mins: 75 });
  await h.page.waitForTimeout(3600);
  check("Abs first stays in the builder's priorities", (await h.ev("pbDefaults().pri"))[0] === "Abs", await h.ev("pbDefaults().pri"));
  f = await facts(h); rules("Abs first, 4 days", f, ["Abs", "Chest", "Back"]);
  // 3. 7 training days: the builder makes 6 sessions and keeps the ranking
  await h.ev(`ls.set("gl.pb", Object.assign(ls.get("gl.pb", {}), { days: 7, pri: ["Calves", "Abs", "Glutes"], rk: 1 }))`);   // as a Build press saves it
  f = await facts(h); check("7 days: 6 sessions", f.days === 6, f.days); rules("7 days, Calves, Abs, Glutes", f, ["Calves", "Abs", "Glutes"]);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 4. builder only (owner's phone): Calves first, 1-day plan, male default, older saved labels, profile ranking
  h = await open({ now: "2027-01-06T09:00:00", hash: "#today" }); await h.page.waitForTimeout(500);
  rules("Calves first, 5 days", await facts(h, { days: 5, exp: "int", mins: 60, pri: ["Calves", "Chest", "Back"], lay: "" }), ["Calves", "Chest", "Back"]);
  rules("1-day plan, Glutes, Abs, Biceps", await facts(h, { days: 1, exp: "int", mins: 90, pri: ["Glutes", "Abs", "Biceps"] }), ["Glutes", "Abs", "Biceps"]);
  rules("male default ranking, 6 days", await facts(h), ["Chest", "Back", "Quads"]);
  rules("male, Look bigger for less, 4 days", await facts(h, { days: 4, exp: "int", mins: 60, pri: ["Shoulders", "Back", "Triceps"] }), ["Shoulders", "Back", "Triceps"]);
  check("older saved labels still read", JSON.stringify(await h.ev('pbPri(["Hamstrings + glutes", "Arms", "Calves"])')) === '["Hamstrings","Glutes","Biceps","Triceps","Calves"]');
  await h.ev('settings.priority = ["Abs", "Glutes", "Chest", "Back"]; ls.set("gl.pb", {}); prioDraft = settings.priority.slice(); document.body.insertAdjacentHTML("beforeend", \'<button id="tps" data-act="priosave"></button>\'); document.getElementById("tps").click()');
  check("a ranking saved in Profile reaches the builder", JSON.stringify(await h.ev("pbDefaults().pri")) === '["Abs","Glutes","Chest"]', await h.ev("pbDefaults().pri"));
  // 5. setup done before 19 Dec saved the old labels in gl.pb: the ranking wins over them, and the builder keeps 3 priorities
  const oldPb = async (rank, pri) => h.ev(`settings.priority = ${JSON.stringify(rank)}; ls.set("gl.pb", { exp: "int", days: 3, lay: "fb3", mins: 60, pri: ${JSON.stringify(pri)} }); pbDefaults().pri`);
  let r = await oldPb(["Glutes", "Hamstrings", "Chest", "Back", "Quads", "Shoulders", "Biceps", "Triceps", "Calves", "Abs"], ["Hamstrings + glutes", "Chest", "Back"]);
  check("old setup, Glutes first: the builder starts with Glutes, Hamstrings, Chest", JSON.stringify(r) === '["Glutes","Hamstrings","Chest"]', r);
  r = await oldPb(["Abs", "Chest", "Back", "Shoulders", "Quads", "Glutes", "Hamstrings", "Biceps", "Triceps", "Calves"], ["Chest", "Back", "Shoulders"]);
  check("old setup, Abs first: the builder starts with Abs, Chest, Back", JSON.stringify(r) === '["Abs","Chest","Back"]', r);
  r = await oldPb([], ["Hamstrings + glutes", "Arms", "Calves"]);
  check("old labels with no ranking: at most 3 priorities", JSON.stringify(r) === '["Hamstrings","Glutes","Biceps"]', r);
  // 6. short sessions: the time cap must not leave a top-3 muscle below a lower-ranked one
  rules("4 days, 45 min, new, Glutes, Abs, Biceps", await facts(h, { days: 4, exp: "new", mins: 45, pri: ["Glutes", "Abs", "Biceps"], lay: "" }), ["Glutes", "Abs", "Biceps"]);
  rules("4 days, 45 min, new, Calves, Chest, Back", await facts(h, { days: 4, exp: "new", mins: 45, pri: ["Calves", "Chest", "Back"], lay: "" }), ["Calves", "Chest", "Back"]);
  rules("6 days, 45 min, 1-3 yrs, Abs, Glutes, Shoulders", await facts(h, { days: 6, exp: "int", mins: 45, pri: ["Abs", "Glutes", "Shoulders"], lay: "" }), ["Abs", "Glutes", "Shoulders"]);
  rules("6 days, 45 min, 3+ yrs, Abs, Glutes, Shoulders", await facts(h, { days: 6, exp: "adv", mins: 45, pri: ["Abs", "Glutes", "Shoulders"], lay: "" }), ["Abs", "Glutes", "Shoulders"]);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
