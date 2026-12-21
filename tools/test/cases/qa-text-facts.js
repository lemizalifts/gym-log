// QA 19 Dec (text facts): app text that was wrong, or did not match the user's own situation. Each was found by a tester.
// New user = the new-friend profile of friends.js; first session = every set of day 1 logged.
const fs = require("fs"), path = require("path");
const { open, check, logSet } = require("../lib.js"), { PROFILES, onboard } = require("../friends.js");
const NEW = PROFILES.find(p => p.name === "new-friend");
const REPO = path.resolve(__dirname, "..", "..", "..");
(async () => {
  // 1. the privacy line shows the date the privacy page changed (PRIVACY_AT), not a typed date
  let h = await open({ ls: { "gl.privacySeen": "" } }); await h.ev("loadFacts()");
  const pv = await h.page.evaluate(() => (document.querySelector(".privline") || {}).innerText || "");
  // spec change 21 Dec (Kyle, look A): the phone card is one short line with day and short month
  const at = await h.ev(`new Date(PRIVACY_AT + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })`);
  check("privacy line says the date in PRIVACY_AT (" + at + ")", pv.includes("updated on " + at + "."), pv.slice(0, 60));
  // 2. one pyramid layer is "1 layer"
  const py = await h.ev(`factLines({ bw: 80, ton: 2000, reps: 100, prs: [], parts: 0 }, { life: 3000, steps: 0, stepsLife: 0, only: ["pyramid"] }, x => x.n, () => 0.3, { blk: new Set(), wk: new Set() }, "q").map(c => c.t).join(" ")`);
  check("session facts: a pyramid of 1 layer, not 1 layers", /pyramid of 1 layer,/.test(py), py);
  // 3. patch note grammar
  await h.ev(`patchLoad()`);   // patch notes load from patch-notes.json when Me opens (21 Dec)
  const pn = await h.ev(`PATCH_NOTES.find(n => n[0] === "1.195.0")[2]`);
  check("patch note 1.195.0 names the You page in a correct sentence", /^The You page now has a profile card/.test(pn), pn);
  // 8b. Today food target uses the same number format as setup (3,260)
  await h.ev(`D.targets.forEach(r => { if (/^Calorie target, now/.test(String(r[0] || ""))) r[1] = "3260"; }); render()`); await h.page.waitForTimeout(300);
  const tg = await h.page.evaluate(() => ((document.querySelector('.f[data-col="K"] .fx') || {}).textContent || "").trim());
  check("Today calorie target reads 3,260 as in setup", tg === "Target: 3,260", tg);
  await h.browser.close();

  // 4. PC setup goal help: no "sets sets"
  const pc = fs.readFileSync(path.join(REPO, "obpc.js"), "utf8");
  check("PC setup goal help has no 'sets sets' typo", !/sets sets/.test(pc));

  // 5. new user, first session
  h = await open(Object.assign({ hash: "#train" }, NEW.opt)); await onboard(h);
  await h.ev(`settings.gyms = [{ id: "g1", name: "Iron Works", has: {}, swaps: {}, pts: [] }]; settings.gymMain = "g1"; gymQ = null; gymChecked = ""; ls.set("gl.gymAsk", "")`);
  await h.page.evaluate(() => { location.hash = "#train"; }); await h.page.waitForTimeout(300);
  const gq = await h.ev(`(async () => { gymQ = null; gymChecked = ""; await gymCheck(); return gymQ && gymQ.k; })()`);
  check("no 'Same gym as last time?' before the first session", gq !== "same", gq);
  const ix = await h.ev(`dayRows(week, day).map(x => [rows.indexOf(x), x.sets])`), rest = [];
  for (const [e, [i, n]] of ix.entries()) { await h.ev(`curEx = ${e}; render()`); await h.page.waitForTimeout(150); for (let k = 0; k < n; k++) { await logSet(h, i, k, 8, 2, 40); await h.page.waitForTimeout(120); rest.push(await h.page.evaluate(() => document.getElementById("tX").textContent)); } }
  check("rest bar after the last set of the session does not say 'next exercise'", !/next exercise/.test(rest[rest.length - 1]), rest[rest.length - 1]);
  check("rest bar after the last set of an earlier exercise still says 'next exercise'", /next exercise/.test(rest[ix[0][1] - 1]), rest[ix[0][1] - 1]);
  await h.ev("nutshell()"); await h.page.waitForTimeout(500);
  const nut = await h.page.evaluate(() => document.getElementById("nutshell").innerText);
  check("first session ever: no 'No new bests' line", !/No new bests|above your best/.test(nut), nut.slice(0, 200));

  // 8a. phone setup chip shows 82.5 kg as typed
  const ch = await h.ev(`(() => { const o = ob; ob = { step: OB.indexOf("act"), name: "Sam", age: 24, hcm: 180, hu: "cm", wkg: 82.5, wu: "kg", goals: [], wdays: [] }; const r = obChipList(); ob = o; return r.find(c => c[0] === "weight")[1]; })()`);
  check("setup chip shows 82.5 kg, not 83 kg", ch === "82.5 kg", ch);

  // 6. block builder for a user with no plan; page name in the builder
  await h.ev(`rows.length = 0; pb = null`); await h.page.evaluate(() => { location.hash = "#plan/build"; }); await h.page.waitForTimeout(400);
  await h.page.evaluate(() => document.querySelector("[data-act=pbbuild]").click()); await h.page.waitForTimeout(400);
  const bt = await h.page.evaluate(() => document.getElementById("view").innerText);
  check("builder with no plan does not say 'your current plan'", !/current plan/.test(bt), (bt.match(/[^\n]{0,40}current plan[^\n]{0,20}/) || [""])[0]);
  check("builder does not send a PC user to 'You' (the PC calls it Me)", !/any time in You\b/.test(bt));
  check("new user: no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // 7. PC setup activity answers are the phone's (OB_ACT)
  h = await open({ ls: { "gl.onboarded": false }, vp: [1833, 1000] });
  await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  const want = await h.ev(`OB_ACT.map(a => a[1])`), go = async () => { await h.page.click("#onboard .op-page:not(.leaving) #obpGo"); await h.page.waitForTimeout(450); };
  await go(); await h.page.fill("#obpName", "Sam"); await h.page.click("[data-pk=gender][data-v=male]"); await h.page.fill("[data-tn=by]", "2001"); await h.page.dispatchEvent("[data-tn=by]", "input"); await go();
  const acts = await h.page.evaluate(() => [...document.querySelectorAll("#onboard .op-page:not(.leaving) [data-pk=act] b")].map(b => b.textContent));
  check("PC setup activity answers match the phone and Me > Profile", JSON.stringify(acts) === JSON.stringify(want), { pc: acts, phone: want });
  await h.browser.close();
})();
