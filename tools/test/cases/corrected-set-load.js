/* 28 Dec: reps or RIR of an earlier set are corrected. The Load box shows the load of the last set, and that load went into the
   corrected set too (60 kg became 50 kg). Real taps; the sets are read back from the sheet. */
const { open, check, until, rested } = require("../lib.js");
const N = "Pendulum squat";
const job = async (name, opt, f, want) => { let r, h; try {
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true, ...opt }); const p = h.page; p.setDefaultTimeout(8000); await rested(h);
  const n = await h.ev(`rows.find(x => x.week === 2 && x.day === "D1" && x.plain === ${JSON.stringify(N)}).r`), C = `.card[data-r="${n}"] `, S = k => C + `.set[data-k="${k}"] `;
  if (opt.pre) await h.ev(opt.pre); await h.ev("curEx = 0; render(); 1");
  const type = async (q, v) => { await p.click(q); await p.keyboard.press("Control+A"); await p.keyboard.type(String(v)); };
  const save = async k => { await p.click(S(k) + "[data-a=save]"); await p.waitForTimeout(1200); await until(h, "!saving.size && !queue.length"); };
  const t = { h, p, C, S, type, save, rir: (k, v) => p.click(S(k) + `.rir button[data-v="${v}"]`), load: v => type(C + "[data-a=load]", v), edit: async k => { if (await p.locator(S(k) + ".fsl").isVisible()) await p.click(S(k) + ".fsl"); },
    plates: async v => { for (const k of [0, 1, 2]) await type(C + `[data-a=horn][data-k="${k}"]`, v[k]); }, row: () => (h.sheet.read(`Log!A${n}:AV${n}`) || [])[0].map(String) };
  t.ask = async (k, b) => { await p.click(S(k) + "[data-a=save]"); await p.waitForTimeout(500); await p.locator(S(k) + ".oddask button", { hasText: b }).click(); await p.waitForTimeout(1200); await until(h, "!saving.size && !queue.length"); };   // Kyle 28 Dec: a typed load asks first (load-asks.js)
  t.set = async (k, load, reps) => { await (Array.isArray(load) ? t.plates(load) : t.load(load)); await type(S(k) + (opt.uni ? "[data-a=repsL]" : "[data-a=reps]"), reps); if (opt.uni) await type(S(k) + "[data-a=repsR]", reps); await t.rir(k, 2); await save(k); };
  await f(t); const v = t.row(); r = { sets: [[v[29], v[8], v[9]], [v[30], v[10], v[11]]].map(a => a.join()).join(" | "), box: await p.inputValue(C + "[data-a=load]"), errs: h.errs.slice(0, 2), split: v.find(s => /^\d+\/\d+\/\d+/.test(s)) };
  } catch (e) { r = String(e).slice(0, 700); } if (h) await h.browser.close(); const ok = typeof r === "object" && !r.errs.length && Object.entries(want).every(([k, w]) => r[k] === w); check(name, ok, r); };
const two = async t => { await t.set(0, 60, 12); await t.set(1, 50, 10); await t.edit(0); };
(async () => {
  await Promise.all([
    job("the reps of set 1 are corrected: it keeps 60 kg, the box keeps 50", {}, async t => { await two(t); await t.type(t.S(0) + "[data-a=reps]", 11); await t.save(0); }, { sets: "60,11,2 | 50,10,2", box: "50" }),
    job("PC layout: only the RIR of set 1 is corrected", { vp: [1440, 900], ls: { "gl.phonelay": false } }, async t => { await two(t); await t.rir(0, 1); await t.save(0); }, { sets: "60,12,1 | 50,10,2", box: "50" }),
    job("one side at a time: the left reps are corrected", { uni: 1, pre: `saveMach(mk(rows.find(x => x.week === 2 && x.day === "D1" && x.plain === "${N}")), { 8: "uni" }); 1` }, async t => { await two(t); await t.type(t.S(0) + "[data-a=repsL]", 11); await t.save(0); }, { sets: "60,11,2 | 50,10,2" }),
  ]);
  await Promise.all([
    job("a lift in pounds: set 1 keeps its load", { settings: { units: { w: "lb" } } }, async t => { await t.set(0, 135, 12); const a = t.row()[29]; await t.set(1, 115, 10); await t.edit(0); await t.type(t.S(0) + "[data-a=reps]", 11); await t.save(0); if (t.row()[29] !== a || !(a > 61 && a < 62)) throw a + " became " + t.row()[29]; }, { box: "115" }),
    job("torque arm: set 1 keeps its load and its plates", { pre: `D.lib[libRowOf("${N}")][20] = "TA"; 1` }, async t => { await t.set(0, [20, 20, 20], 12); await t.set(1, [20, 20, 10], 10); await t.edit(0); await t.type(t.S(0) + "[data-a=reps]", 11); await t.save(0); const s = await t.h.ev(`rows.find(x => x.r === ${await t.p.locator(t.C.trim()).getAttribute("data-r")}).s.slice(0, 2).map(z => z.split).join(" | ")`); if (s !== "20/20/20 | 20/20/10") throw s; }, { sets: "60,11,2 | 50,10,2" }),
    job("a load typed by hand still goes into the corrected set", {}, async t => { await t.set(0, 60, 12); await t.edit(0); await t.load(65); await t.type(t.S(0) + "[data-a=reps]", 11); await t.ask(0, "Change to 65"); }, { sets: "65,11,2 | ,," }),
    job("torque arm: plates typed by hand still go into the corrected set", { pre: `D.lib[libRowOf("${N}")][20] = "TA"; 1` }, async t => { await t.set(0, [20, 20, 20], 12); await t.edit(0); await t.plates([20, 20, 30]); await t.type(t.S(0) + "[data-a=reps]", 11); await t.ask(0, "Change to 70"); }, { sets: "70,11,2 | ,," }),
  ]);
  // from the review: an iPhone leaves the cursor in the box after a tap on Save, so no change event comes first; and the sheet is read again while plates are typed
  await Promise.all([
    job("the load is typed last and the cursor stays in its box: it goes into the corrected set", {}, async t => { await t.set(0, 60, 12); await t.edit(0); await t.type(t.S(0) + "[data-a=reps]", 11); await t.load(65); await t.p.evaluate(q => document.querySelector(q).click(), t.S(0) + "[data-a=save]"); await t.p.waitForTimeout(500); await t.p.locator(t.S(0) + ".oddask button", { hasText: "Change to 65" }).click(); await t.p.waitForTimeout(1200); await until(t.h, "!saving.size && !queue.length"); }, { sets: "65,11,2 | ,," }),
    job("torque arm: the sheet is read again after the plates are typed: they still go in", { pre: `D.lib[libRowOf("${N}")][20] = "TA"; 1` }, async t => { await t.set(0, [20, 20, 20], 12); await t.edit(0); await t.plates([20, 20, 30]); await t.type(t.S(0) + "[data-a=reps]", 11); await t.h.ev("digest(); 1"); await t.ask(0, "Change to 70"); }, { sets: "70,11,2 | ,," }),
    job("torque arm: a plate box is touched, the card is drawn again, then set 1 is corrected: it keeps its load", { pre: `D.lib[libRowOf("${N}")][20] = "TA"; 1` }, async t => { await t.set(0, [20, 20, 20], 12); await t.set(1, [20, 20, 10], 10); await t.type(t.C + '[data-a=horn][data-k="2"]', 15); await t.h.ev("document.activeElement.blur(); render(); 1"); await t.edit(0); await t.type(t.S(0) + "[data-a=reps]", 11); await t.save(0); }, { sets: "60,11,2 | 50,10,2" }),
    job("the number that the box already shows is typed for set 1 on purpose: it goes in", {}, async t => { await two(t); await t.load(50); await t.type(t.S(0) + "[data-a=reps]", 11); await t.ask(0, "Change to 50"); }, { sets: "50,11,2 | 50,10,2" }),
    job("a load typed last goes into set 1 only, not into the next set that is corrected", {}, async t => { await two(t); await t.type(t.S(0) + "[data-a=reps]", 11); await t.load(65); await t.p.evaluate(q => document.querySelector(q).click(), t.S(0) + "[data-a=save]"); await t.p.waitForTimeout(500); await t.p.locator(t.S(0) + ".oddask button", { hasText: "Change to 65" }).click(); await t.p.waitForTimeout(1200); await until(t.h, "!saving.size && !queue.length"); await t.edit(1); await t.type(t.S(1) + "[data-a=reps]", 9); await t.save(1); }, { sets: "65,11,2 | 50,9,2" }),
  ]);
  // 9999 was refused with a sentence, but the same tap then saved the old number
  const huge = tap => async t => { await t.set(0, 60, 12); await t.type(t.S(1) + "[data-a=reps]", 10); await t.rir(1, 2); await t.load(9999); await tap(t); await t.p.waitForTimeout(1200); const s = t.row(); if (s[10]) throw "saved " + [s[30], s[10], s[11]]; await t.load(65); await t.save(1); };
  await Promise.all([
    job("a load of 9999 saves nothing; after it 65 is typed and saved", {}, huge(t => t.p.click(t.S(1) + "[data-a=save]")), { sets: "60,12,2 | 65,10,2" }),
    job("the same, and the cursor stays in the box", {}, huge(t => t.p.evaluate(q => document.querySelector(q).click(), t.S(1) + "[data-a=save]")), { sets: "60,12,2 | 65,10,2" }),
  ]);
})();
