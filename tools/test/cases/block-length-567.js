/* Rulebook P5 (PZ5): the builder starts at 12 weeks for a new lifter, 8 for the middle level, 6 for the highest, and 12 from age 60.
   A length that the person picked or saved always wins. Ages 13 to 17 keep 9. */
const { open, check } = require("../lib.js");
const go = async (set, pb) => { const h = await open({ now: "2026-12-14T09:00:00", token: true, hash: "#plan/build", settings: Object.assign({ days: 3 }, set), ls: pb ? { "gl.pb": pb } : {} }); await h.page.waitForSelector("#view [data-pb=weeks]"); return h; };
const on = h => h.page.evaluate(() => (document.querySelector("#view [data-pb=weeks] button.on") || {}).textContent || "");
const tap = async (h, k, v) => { await h.page.evaluate(([k, v]) => document.querySelector(`#view [data-pb=${k}] button[data-v="${v}"]`).click(), [k, v]); return on(h); };
(async () => {
  for (const [n, set, pb, want] of [["new, 35", { age: 35, exp: "start" }, null, "12"], ["under a year, age unknown", { exp: "lt1" }, null, "12"], ["middle level, 35", { age: 35 }, { exp: "int" }, "8"], ["1 to 3 years, no saved answers", { age: 35, exp: "1to3" }, null, "8"], ["1 to 3 years, only a priority saved", { age: 35, exp: "1to3" }, { pri: ["Chest"] }, "8"], ["middle level, age unknown", {}, { exp: "int" }, "8"],
    ["highest level, 35", { age: 35, exp: "3plus" }, null, "6"], ["highest level, 60", { age: 60, exp: "3plus" }, null, "12"], ["middle level, 60", { age: 60 }, { exp: "int" }, "12"], ["saved 9 weeks, new", { age: 35, exp: "start" }, { exp: "new", weeks: 9 }, "9"], ["saved 9 weeks, 60", { age: 60 }, { exp: "adv", weeks: 9 }, "9"],
    ["age 15", { dob: "2011-06-01", exp: "3plus", ageOk: { band: "teen", guardian: true } }, null, "9"]]) {
    const h = await go(set, pb), r = await on(h); check(`${n}: starts at ${want} weeks`, r === want && !h.errs.length, [r, h.errs.slice(0, 2)]); await h.browser.close(); }
  let h = await go({ age: 35, exp: "3plus" }), r = [await on(h), await tap(h, "exp", "new"), await tap(h, "exp", "int"), await tap(h, "days", 4)];
  check("a change of level moves the length, another answer does not", r.join() === "6,12,8,8", r);
  r = [await tap(h, "weeks", 9), await tap(h, "exp", "new")]; check("after a pick the level does not move it", r.join() === "9,9", r);
  await h.page.evaluate(() => document.querySelector("#view .pbgo").click()); await h.page.waitForSelector("#view .pbvol");
  const b = await h.ev(`({ n: pb.plan.weeks.length, sv: Object.keys(ls.get("gl.pb", {})).sort().join() })`); check("the block has the picked length, and nothing new is saved", b.n === 9 && !/len/.test(b.sv), b); await h.browser.close();
  h = await go({ age: 35 }, { exp: "adv", weeks: 9 }); r = [await on(h), await tap(h, "exp", "new")]; check("a saved length stays when the level changes", r.join() === "9,9", r);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
