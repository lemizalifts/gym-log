// 19 Dec friend-persona run (tools/test/personas.js, 18 new users): the 7 fixes it led to.
const { open, check } = require("../lib.js");
const FRIEND = { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true };
(async () => {
  let h = await open({ now: "2026-12-14T09:00:00", token: true, settings: FRIEND });
  // 1. fewer sessions than free days: the sessions are spread out (Zoe: 3 full-body days, 5 free days -> Mon Tue Wed before)
  const sp = await h.ev(`[spreadDays([0, 1, 2, 3, 4], 3), spreadDays([0, 1, 2, 3, 4, 5], 2), spreadDays([0, 2, 4], 3), spreadDays([5], 1)]`);
  check("3 sessions on 5 free days: Mon Wed Fri", JSON.stringify(sp[0]) === "[0,2,4]", sp[0]);
  check("2 sessions on 6 free days: 3 days apart", (sp[1][1] - sp[1][0]) >= 3, sp[1]);
  check("as many sessions as days: days unchanged", JSON.stringify(sp[2]) === "[0,2,4]" && JSON.stringify(sp[3]) === "[5]", sp.slice(2));
  const to = await h.ev(`(() => { settings.wdays = [0, 1, 2, 3, 4]; settings.split = "fb3"; delete settings.planDays; const a = trainOrder(); settings.planDays = 5; const b = trainOrder(); delete settings.wdays; delete settings.planDays; return [a, b]; })()`);
  check("trainOrder uses the spread days", JSON.stringify(to[0]) === "[0,2,4]" && to[1].length === 5, to);
  // 2. goals have no order
  const gm = await h.ev(`(() => { const o = s => { settings.goals = s; return goalMode(); }; return [o(["health", "strength"]), o(["strength", "health"]), o(["muscle", "strength"]), o(["fatloss", "muscle"]), o(["muscle", "fatloss"]), o(["health", "fatloss"])]; })()`);
  check("goal order does not change the plan", JSON.stringify(gm) === JSON.stringify(["strength", "strength", "", "", "", "cut"]), gm);
  // 3. BMI 30+ with Build muscle or Get stronger: maintenance (Fuel 2.2), not a surplus; BMI under 30 keeps the surplus
  const np = await h.ev(`(() => { Object.assign(settings, { gender: "male", age: 38, height: "178", activity: "most", days: 1, split: "fb1", exp: "1to3", mins: 60 }); const r = [];
    for (const [g, kg] of [[["health", "muscle"], 97], [["health", "strength"], 104], [["muscle"], 80]]) { settings.goals = g; const p = nutriPlan(kg); r.push([p.goal, p.adj, p.kcal, p.maint]); } return r; })()`);
  check("BMI 30 + Build muscle: maintenance", np[0][0] === "maint-high" && np[0][1] === 0 && Math.abs(np[0][2] - np[0][3]) <= 10, np[0]);
  check("BMI 32 + Get stronger: maintenance", np[1][0] === "maint-high" && np[1][1] === 0, np[1]);
  check("BMI 25 + Build muscle: surplus kept", np[2][0] === "gain" && np[2][1] > 0, np[2]);
  await h.browser.close();
  // 4. built plan: quick swaps in Program E:F, not in the same session; 5. Swap list leaves out lifts already in the session
  h = await open({ now: "2026-12-14T09:00:00", token: true, settings: FRIEND, hash: "#train" });
  const alts = await h.ev(`(async () => { pb = { o: Object.assign(pbDefaults(), { exp: "new", days: 3, mins: 60, kit: "full", pri: [] }), plan: null }; pb.plan = pbBuild(pb.o);
    const real = api; let data = null; api = async (m, p, b) => { if (m === "GET" && /Log!A5:R700/.test(decodeURIComponent(p))) return { valueRanges: [{}] }; if (m === "GET") throw { code: "offline" }; if (b && b.data) data = b.data; return {}; };
    try { await writePlan(pb.plan); } catch (e) { if (e.code !== "offline") return String(e.msg || e.code); } finally { api = real; }
    const prog = data.find(d => d.range.startsWith("Program!A5")).values.filter(r => r[0]);
    const bad = prog.filter(r => (r[4] && prog.some(q => q[0] === r[0] && q[3] === r[4])) || (r[5] && prog.some(q => q[0] === r[0] && q[3] === r[5])));
    return { n: prog.length, withAlt: prog.filter(r => r[4] && r[5]).length, bad: bad.length, ex: prog.slice(0, 2).map(r => [r[3], r[4], r[5]]) }; })()`);
  check("built plan: most lifts get 2 quick swaps", alts.withAlt >= alts.n * 0.7, alts);
  check("built plan: no quick swap is in the same session", alts.bad === 0, alts);
  await h.ev(`(() => { const rs = dayRows(week, day); if (rs.length < 2) return; openPicker("swap", rs[0]); })()`); await h.page.waitForTimeout(400);
  const sw = await h.ev(`(() => { const rs = dayRows(week, day), shown = [...document.querySelectorAll("#picker [data-pick]")].map(b => b.dataset.pick); return { n: shown.length, dup: rs.slice(1).filter(y => shown.includes(y.plain)).map(y => y.plain) }; })()`);
  check("Swap list leaves out lifts already in the session", sw.n > 5 && !sw.dup.length, sw);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // 6. PC setup: the muscle order page starts on the Suggested option (Balanced for everyone since SG7, 20 Dec)
  h = await open({ now: "2026-12-14T09:00:00", token: true, settings: FRIEND, ls: { "gl.onboarded": false }, vp: [1440, 900] });
  await h.page.waitForSelector("#onboard.obpc", { timeout: 8000 }).catch(() => {});
  await h.ev(`(() => { Object.assign(ob, { gender: "female", goals: ["muscle"], focus: "", pc: 3 }); return 1; })()`);
  await h.page.evaluate(() => document.querySelector("#onboard #obpGo")?.click()); await h.page.waitForTimeout(500);
  const fo = await h.ev(`[ob.focus, ob.prio.slice(0, 3).join(), document.querySelector("#onboard .op-page:not(.leaving) [data-focus].on")?.dataset.focus || ""]`);
  check("PC setup: Suggested focus is picked when nothing was picked", fo[0] === "balanced" && /^Chest/.test(fo[1]) && fo[2] === "balanced", fo);
  await h.browser.close();
})();
