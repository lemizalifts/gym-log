/* Issue 702: height and weight started at 171 cm and 72 kg for everyone, and a weight left alone is saved. They must start
   near the chosen gender, follow a new choice, and never replace a value the person set or already has.
   Run: node tools/test/cases/setup-size.js */
const { open, check } = require("../lib.js"), nf = require("../friends.js").PROFILES.find(p => p.name === "new-friend").opt;
const size = h => h.ev("[ob.hcm, ob.wkg].join()"), wait = (h, ms = 450) => h.page.waitForTimeout(ms);
const phone = async (more = {}) => { const h = await open(Object.assign({ hash: "" }, nf, { vp: [390, 844], touch: true }, more)); await wait(h, 800);
  await h.ev("document.getElementById('obGo').click()"); await wait(h); await h.ev("ob.name = 'Sam', obFoot()"); await h.ev("document.getElementById('obGo').click()"); await wait(h); return h; };
const pick = async (h, g) => { await h.ev(`document.querySelector("[data-obg] [data-v=${g}]").click()`); };
const jobs = [["female", "164,65"], ["male", "178,80"], ["nonbinary", "171,72"]].map(([g, want]) => async () => {
  const h = await phone(); await pick(h, g); const now = await size(h); check(`phone, ${g}: starts at ${want}`, now === want, now); await h.browser.close(); });
jobs.push(async () => { const h = await phone(); await h.ev("obWheel('hcm', 190)"); await pick(h, "female"); const now = await size(h);
  check("phone: a height the person set stays, the weight follows", now === "190,65", now); await h.browser.close(); });
jobs.push(async () => { const h = await phone(); await pick(h, "male"); await wait(h); for (const st of ["height", "weight"]) { await h.ev(`ob.step = OB.indexOf("${st}"), obShow(true)`); await wait(h, 900); }
  await h.ev('ob.step = OB.indexOf("gender"), obShow(true)'); await wait(h); await pick(h, "female"); const now = await size(h);
  check("phone: pages that were only looked at still follow a new choice", now === "164,65", now); await h.browser.close(); });
jobs.push(async () => { const h = await phone({ settings: Object.assign({}, nf.settings, { height: "183" }) }); await pick(h, "female"); const now = await size(h);
  check("phone: a saved height stays", now === "183,65", now); await h.browser.close(); });
jobs.push(async () => { const h = await open(Object.assign({ hash: "" }, nf, { vp: [390, 844], touch: true, ls: { "gl.onboarded": false, "gl.obDraft": { step: 0, name: "Sam", gender: "", hcm: 190, wkg: 90, wTouched: true } } })); await wait(h, 800);
  await h.ev('ob.step = OB.indexOf("gender"), obShow(true)'); await wait(h); await pick(h, "female"); const now = await size(h);
  check("phone: a setup left half done before this version keeps its height and weight", now === "190,90", now); await h.browser.close(); });
jobs.push(async () => { const h = await open({ ls: { "gl.onboarded": false }, vp: [1833, 1000], settings: { height: "", gender: "" } }); await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 });
  await h.page.click("#onboard .op-page:not(.leaving) #obpGo"); await wait(h); await h.ev("ob.hAuto = ob.wAuto = true"); const at = [];
  for (const g of ["female", "male"]) { await h.page.click(`[data-pk=gender][data-v=${g}]`); await wait(h, 150); at.push(await size(h)); }
  check("PC: both follow the choice", at.join(" ") === "164,65 178,80", at);
  await h.page.fill("#obpName", "Sam"); await h.page.click("#onboard .op-page:not(.leaving) #obpGo"); await wait(h);
  await h.page.click("[data-pseg=wu] [data-v=kg]"); await h.page.fill("[data-tn=kg]", "60"); await h.page.dispatchEvent("[data-tn=kg]", "input"); await h.ev("GN_SIZE(ob, 'female')");
  const now = await size(h); check("PC: a typed weight stays", now === "164,60", now); await h.browser.close(); });
(async () => { for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map(j => j())); })().catch(e => { console.log("FAIL " + e.message); process.exit(1); });
