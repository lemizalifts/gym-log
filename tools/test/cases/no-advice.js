// No weekly weight target and no "Add / Take away 150 kcal" for a person under 18 or held under BMI 18.5:
// on screen, in Targets B12:B13 (no loss target) and in the sheet's Calorie advice cell (B24).
// Run: node tools/test/cases/no-advice.js
const { open, check } = require("../lib.js");
const base = { nutri: "auto", height: 165, gender: "female", age: 45, dob: "1981-03-01", calm: false };
const mk = (kg, adv, cells) => D => { D.daily.slice(0, 14).forEach(r => { r[8] = String(kg); r[9] = String(kg); }); const set = (l, v) => { const r = D.targets.find(x => x && String(x[0]).startsWith(l)); if (r) r[1] = v; };
  if (adv != null) set("Calorie advice", adv); if (cells) { set("Target gain, low", cells[0]); set("Target gain, high", cells[1]); } };
const go = async (s, kg, adv, cells, opt) => { const h = await open(Object.assign({ now: "2026-12-27T19:00:00", hash: "#progress/body", settings: Object.assign({}, base, { weight: String(kg) }, s), mut: mk(kg, adv, cells) }, opt)); await h.page.waitForTimeout(700); return h; };
const READ = `(async () => { const n = nutriApply(); render(); await new Promise(r => setTimeout(r, 900)); const t = document.querySelector("#view").innerText, a = "Targets!B" + tgtRow("Calorie advice");
  return { goal: n.goal, hold: n.hold || "", kcal: n.kcal, maint: n.maint, lo: num(tgt("Target gain, low")), hi: num(tgt("Target gain, high")), line: (t.match(/Target [^\\n.]*(\\.\\d[^\\n.]*)*/) || [""])[0], adv: /150 kcal/.test(t), card: /Body weight/.test(t),
    advW: queue.flatMap(x => x.data || []).filter(x => x.range === a).map(x => x.values[0][0]), errs: 0 }; })()`;
(async () => {
  let h, r;
  h = await go({ goals: ["fatloss"] }, 80, "Keep calories"); r = await h.ev(READ);
  check("Lose fat, adult: the loss target and the advice stay", r.lo === -0.56 && r.hi === -0.4 && /Target loss/.test(r.line) && r.advW.length === 0, r); await h.browser.close();
  h = await go({ goals: ["muscle"] }, 62, "Take away 150 kcal"); r = await h.ev(READ);
  check("Build muscle, adult: the gain target and the advice stay", r.lo === 0.1 && r.hi === 0.25 && /Target gain/.test(r.line) && r.adv && r.advW.length === 0, r); await h.browser.close();
  // under 18: the loss target main writes, "Take away 150 kcal" on screen, and the same words in the sheet cell
  for (const [name, s, adv, cells] of [["age 16, Lose fat", { goals: ["fatloss"] }, "Take away 150 kcal", null], ["age 16, Lose fat, sheet already holds the app's loss target", { goals: ["fatloss"] }, "Take away 150 kcal", ["-0.42", "-0.3"]], ["age 16, Build muscle, growing fast", { goals: ["muscle"] }, "Take away 150 kcal", null], ["age 16, Get fitter, flat weight", { goals: ["fitness"] }, "Add 150 kcal", null]]) {
    h = await go(Object.assign({ age: 16, dob: "2010-03-01", ageOk: { band: "teen", guardian: true } }, s), 60, adv, cells); if (cells) await h.ev(`ls.set("gl.rateW", [-0.42, -0.3])`); r = await h.ev(READ);
    check(`${name}: the sheet holds no weekly loss target`, !(r.lo < 0) && !(r.hi < 0), r);
    check(`${name}: the screen shows no weekly target and no "150 kcal" advice (Body weight card open)`, r.card && !r.line && !r.adv, r);
    check(`${name}: the sheet's advice cell is emptied, once`, r.advW.length === 1 && r.advW[0] === "", r.advW);
    check(`${name}: no errors`, !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
  h = await go({ goals: ["fatloss"], height: 180 }, 58, "Take away 150 kcal"); r = await h.ev(READ);   // BMI 17.9
  check("adult held under BMI 18.5: no weekly target on screen, no loss target and no advice in the sheet", r.hold === "bmi" && !(r.lo < 0) && !r.line && !r.adv && r.advW.length === 1 && r.advW[0] === "", r); await h.browser.close();
  h = await go({ goals: ["muscle"] }, 62, ""); r = await h.ev(READ);
  check("adult who emptied the advice cell on their own: the app leaves it empty", r.advW.length === 0, r.advW); await h.browser.close();
  h = await go({ goals: ["muscle"], advOff: 1 }, 62, ""); r = await h.ev(READ);   // turned 18, or the hold ended: the app emptied the cell before
  check("adult whose cell the app emptied before: the sheet's formula comes back, once, and the mark is cleared", (await h.ev("settings.advOff")) == null && r.advW.length === 1 && /^=IF\(B\d+="","Wait for week 3",IF\(B\d+<B\d+,"Add 150 kcal",IF\(B\d+>B\d+\+0\.05,"Take away 150 kcal","Keep calories"\)\)\)$/.test(r.advW[0]), r.advW); await h.browser.close();
  h = await go({ goals: ["fatloss"], age: 16, dob: "2010-03-01", ageOk: { band: "teen", guardian: true } }, 60, "Take away 150 kcal", ["-0.42", "-0.3"]); r = await h.ev(READ);
  check("age 16, loss target written from another phone: it still goes", r.lo === 0.1 && r.hi === 0.25 && r.advW[0] === "", r); await h.browser.close();
  h = await go({ goals: ["fatloss"], age: 16, dob: "2010-03-01", ageOk: { band: "teen", guardian: true }, nutri: "manual" }, 60, "Take away 150 kcal", ["-0.42", "-0.3"]);
  r = await h.ev(`(async () => { nutriApply(); render(); await new Promise(r => setTimeout(r, 900)); const a = "Targets!B" + tgtRow("Calorie advice"); return { lo: num(tgt("Target gain, low")), hi: num(tgt("Target gain, high")), advW: queue.flatMap(x => x.data || []).filter(x => x.range === a).map(x => x.values[0][0]), kcal: tgt("Calorie target, now") }; })()`);
  check("age 16 with own targets (I set them): the sheet's advice cell is emptied and the loss target goes", r.lo === 0.1 && r.hi === 0.25 && r.advW.length === 1 && r.advW[0] === "", r); await h.browser.close();
  h = await go({ goals: ["fitness"], nutri: "manual" }, 70, "Keep calories", ["0.1", "0.25"]);
  r = await h.ev(`(async () => { const k = tgt("Calorie target, now"); nutriApply(); await new Promise(r => setTimeout(r, 900)); return { same: tgt("Calorie target, now") === k, lo: num(tgt("Target gain, low")), w: queue.flatMap(x => x.data || []).length }; })()`);
  check("adult with own targets: the app writes nothing", r.same && r.lo === 0.1 && r.w === 0, r); await h.browser.close();
  h = await go({ goals: ["fatloss"], height: 180 }, 58, "Keep calories");
  r = await h.ev(`(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)), a = "Targets!B" + tgtRow("Calorie advice"), kg = v => { D.daily.slice(0, 14).forEach(r => { r[8] = String(v); r[9] = String(v); }); const s = D.targets.find(x => x[0] === "Start bodyweight"); if (s) s[1] = String(v); settings.weight = String(v); nutriApply(); };
    kg(58); await wait(800); kg(68); await wait(800); kg(58); await wait(800); return queue.flatMap(x => x.data || []).filter(x => x.range === a).map(x => String(x.values[0][0]).slice(0, 4)); })()`);
  check("held, then a wrong weight typed and put right in one visit: the advice cell ends empty", r.length >= 2 && r[r.length - 1] === "" && r[r.length - 2] === "=IF(", r); await h.browser.close();
  h = await go({ goals: ["fatloss"] }, 80, "Keep calories");
  r = await h.ev(`(async () => { const set = (l, v) => { const r = D.targets.find(x => x && String(x[0]).startsWith(l)); if (r) r[1] = v; }; nutriApply(); await new Promise(r => setTimeout(r, 900)); const before = String(ls.get("gl.rateW", null)), q0 = queue.length;
    ls.set("gl.cview", { id: "lifter", name: "L", who: "L", at: 1 }); const cv = CV(); set("Target gain, low", "0.1"); set("Target gain, high", "0.25"); set("Calorie advice", ""); nutriApply.adv = 0; nutriApply(); await new Promise(r => setTimeout(r, 900));
    const out = { cv: !!cv, before, inCv: String(ls.get("gl.rateW", null)), adv: nutriApply.adv || 0, lo: num(tgt("Target gain, low")), queued: queue.length - q0 }; ls.del("gl.cview"); return out; })()`);
  check("coach view: the lifter's sheet and the coach's own stored pair are left alone", r.cv && r.inCv === r.before && !r.adv && r.lo === 0.1 && r.queued === 0, r); await h.browser.close();
  // standard cases: no signal and a fast double call
  h = await go({ goals: ["fatloss"], age: 16, dob: "2010-03-01", ageOk: { band: "teen", guardian: true } }, 60, "Take away 150 kcal", ["-0.42", "-0.3"], { token: true, mode: "offline" });
  r = await h.ev(`(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)), q = () => queue.flatMap(x => x.data || []), lo = "Targets!B" + tgtRow("Target gain, low"), a = "Targets!B" + tgtRow("Calorie advice");
    nutriApply(); nutriApply(); await wait(1200); nutriApply(); render(); await wait(1200); return { lo: q().filter(x => x.range === lo).map(x => x.values[0][0]), adv: q().filter(x => x.range === a).map(x => x.values[0][0]), now: num(tgt("Target gain, low")) }; })()`);
  check("no signal + double call, age 16: one template target and one emptied advice cell wait in the queue", r.lo.length === 1 && r.lo[0] === 0.1 && r.now === 0.1 && r.adv.length === 1 && r.adv[0] === "", r);
  check("no signal: no errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
