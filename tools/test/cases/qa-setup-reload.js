// A reload in the middle of setup keeps the answers and opens on the same step, on the phone setup and on the PC setup
// (obpc.js). The kept answers are cleared when setup finishes.
const { open, check } = require("../lib.js");
const { PROFILES, onboard } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend");
const state = h => h.ev(`ob ? JSON.stringify({ step: ob.step, pc: ob.pc, name: ob.name, age: ob.age, wdays: ob.wdays }) : "none"`).then(s => s === "none" ? null : JSON.parse(s));
(async () => {
  // phone: answer the first steps, stand on step 5 (weight), reload
  let h = await open(Object.assign({}, nf.opt));
  for (let i = 0; i < 5; i++) { await h.ev(`Object.assign(ob, { name: "Pat", gender: "female", age: 41 }); obFoot()`); await h.page.evaluate(() => document.getElementById("obGo").click()); await h.page.waitForTimeout(500); }
  const before = await state(h);
  await h.page.reload(); await h.page.waitForTimeout(1200);
  let after = await state(h);
  check("phone: before the reload setup is on step 5 with the answers", before && before.step === 5 && before.name === "Pat", before);
  check("phone: after the reload setup opens on step 5 with the same answers", !!after && after.step === 5 && after.name === "Pat" && after.age === 41, after);
  check("phone: the step on screen is the weight step", await h.ev(`OB[ob.step]`) === "weight" && await h.page.evaluate(() => !!document.querySelector("#onboard.on #obStage")));
  // finishing clears the kept answers
  await onboard(h, { wdays: [0, 2, 4], split: "own" }); await h.page.waitForTimeout(800);
  check("phone: after finish nothing is kept", (await h.ev(`ls.get("gl.obDraft", null)`)) === null && await h.ev("settings.name") === "Pat");
  check("phone: no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
  // PC: wide setup, stand on page 5, reload
  h = await open(Object.assign({}, nf.opt, { vp: [1833, 1000] }));
  await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  await h.ev(`Object.assign(ob, { name: "Pat", gender: "female", age: 41, goals: ["muscle"], exp: "new", wdays: [0, 2, 4], mins: 60, act: "light", pc: 5 }); obpApi.obpShow(true); 1`);
  await h.page.waitForTimeout(300);
  await h.page.reload(); await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {}); await h.page.waitForTimeout(800);
  after = await state(h);
  check("PC: after the reload setup opens on page 5 with the same answers", !!after && after.pc === 5 && after.name === "Pat" && after.age === 41 && JSON.stringify(after.wdays) === "[0,2,4]", after);
  check("PC: no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
