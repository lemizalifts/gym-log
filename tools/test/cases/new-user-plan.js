/* Kyle 24 Dec "New-user plan first": setup ends with the picked plan on one page, and one tap puts it in the sheet. Before this the sheet
   kept the example plan of the template until the person found two more buttons, and Today and Train opened that example. */
const { open, check } = require("../lib.js"), fs = require("fs"), path = require("path");
const TPL = (() => { const P = Array.from({ length: 41 }, () => []), t = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../template.json"), "utf8"));
  for (const s of t.sheets) if (s.properties.title === "Program") for (const d of s.data || []) (d.rowData || []).forEach((r, i) => (r.values || []).forEach((c, k) => { const u = (c || {}).userEnteredValue, v = u && (u.stringValue ?? u.numberValue), R = (d.startRow || 0) + i - 4; if (v != null && R >= 0 && R < 41) P[R][(d.startColumn || 0) + k] = String(v); }));
  return P.map(r => Array.from(r, v => v ?? "")); })();
const fresh = D => { D.prog = TPL.map((r, i) => { const v = (D.prog[i] || []).slice(); r.forEach((c, k) => { v[k] = c; }); return v; }); D.log.forEach(v => { for (let k = 7; k < v.length; k++) if (k < 25 || k > 28) v[k] = ""; }); };
const BASE = { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, issues: [], issueType: {}, wdays: [], split: "", styles: [], name: "", tplOk: 0 };
const ANS = { name: "Sam", gender: "male", std: "m", age: 30, act: "desk", goals: ["muscle"], styles: ["pump"], exp: "start", wdays: [0, 2, 4], days: 3, mins: 60, split: "fb3", focus: "bigger", wear: "None" };
const W = (h, ms) => h.page.waitForTimeout(ms), txt = (h, s) => h.page.evaluate(s => (document.querySelector(s) || {}).innerText || "", s);
const start = o => open({ now: "2026-12-26T09:00:00", token: true, sheet: true, mut: fresh, settings: { ...BASE, ...(o || {}).set }, ls: { "gl.onboarded": undefined, "gl.migCred2": { "friend-sheet": 1 }, ...(o || {}).ls }, ...(o || {}).open });
const shot = async (h, n) => { if (process.env.SHOTS) await h.page.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
const planWrites = h => h.writes.filter(w => /Program!A5:AM45|Log!A5:F/.test(w)).length;
async function setup(h, ans, kit, hurt, sore) {   // the pages before "kit" get their answers by code; the new pages are tapped
  await h.ev("showOnboarding()"); await W(h, 700);
  await h.ev(`Object.assign(ob, ${JSON.stringify({ ...ANS, ...ans })}); ob.start = isoDay(obStarts()[0]); ob.step = OB.indexOf("split"); obShow(true); 1`); await W(h, 500);
  const seen = []; const at = async () => { const s = await h.ev("OB[ob.step]"); seen.push(s); return s; };
  await h.page.click("#obGo"); await W(h, 600);
  if (await at() === "kit") { check("setup, equipment: nothing is picked beforehand", !(await h.page.$$("[data-obkit] .on")).length); await shot(h, "setup-kit"); await h.page.click(`[data-obkit] [data-v=${kit}]`); await W(h, 800); await at(); }
  if (seen[seen.length - 1] === "pain") { check("setup, pain: Continue waits for an answer", await h.page.$eval("#obGo", b => b.disabled)); await h.page.click(`[data-obhurt] [data-v=${hurt}]`); await W(h, 500);
    if (sore) { check("setup, pain: Yes needs a place", await h.page.$eval("#obGo", b => b.disabled)); for (const s of sore) await h.page.click(`[data-obsore] [data-v=${s}]`); await W(h, 200); await shot(h, "setup-pain"); }
    await h.page.click("#obGo"); await W(h, 600); await at(); }
  await h.ev(`ob.step = OB.indexOf("done"); obShow(true); obFoot(); 1`); await W(h, 600); await h.page.click("#obGo"); await W(h, 4200); return seen;
}
(async () => {
  let h = await start();
  check("the check value of the example plan is the one of template.json", await h.ev(`planSig(${JSON.stringify(TPL)}) === TPL_PLAN`), await h.ev(`planSig(${JSON.stringify(TPL)})`));
  const seen = await setup(h, {}, "full", "yes", ["knee"]);
  check("setup asks equipment, then pain, then the start day", seen.join() === "kit,pain,start", seen);
  check("the plan page opens, with Use this plan in view", await h.ev("location.hash") === "#plan/build" && await h.page.evaluate(() => { const b = document.querySelector("[data-act=pbuse]"), r = b && b.getBoundingClientRect(); return !!r && r.top > 0 && r.bottom < innerHeight; }));
  const t = await txt(h, "#view"); await shot(h, "plan-page");
  check("the plan page shows full body, the equipment and the pain", /Full body A/i.test(t) && /Full gym/.test(t) && /knee/i.test(t), t.slice(0, 400));
  check("before the tap: nothing is written to the plan", planWrites(h) === 0 && await h.ev("planIsTemplate()"));
  // left before the tap
  await h.page.reload(); await W(h, 1500); await h.ev(`location.hash = "#today"`); await W(h, 600);
  let td = await txt(h, "#view"); await shot(h, "today-notice");
  check("Today: the plan is not in use yet, and the example session is not named", /not in use yet/.test(td) && !/Lower A/.test(td), td.slice(0, 300));
  await h.ev(`location.hash = "#train"`); await W(h, 700); check("Train: the same card, no example session", /not in use yet/.test(await txt(h, "#view")) && !await h.page.$("#deck")); await shot(h, "train-notice");
  await h.page.click("#tplcard a.btn"); await W(h, 800);
  check("Finish your plan opens the same plan", /Full body A/i.test(await txt(h, "#view")) && /knee/i.test(await txt(h, "#view")));
  const want = await h.ev("pb.plan.ses.map(s => [s.name, s.ex.map(x => x.name)])");
  // no signal at the tap
  h.state.mode = "offline"; await h.page.click("[data-act=pbuse]"); await W(h, 2500);
  check("no signal at the tap: the page stays and says it, and the plan is kept", await h.page.evaluate(() => /Try again/.test((document.querySelector("[data-act=pbuse]") || {}).textContent)) && await h.ev("planIsTemplate()"), await txt(h, "#pbmsg"));
  h.state.mode = "ok"; await h.page.click("[data-act=pbuse]"); await W(h, 3500);
  const prog = (h.sheet.read("Program!A5:AM45") || []).filter(r => r[3]);
  check("after the tap: the sheet holds the picked sessions and their lifts", prog.map(r => r[3]).join() === want.flatMap(w => w[1]).join() && prog.filter(r => r[2]).map(r => r[2]).join() === want.map(w => w[0]).join(), [prog.slice(0, 3).map(r => r.slice(0, 5)), want[0]]);
  check("after the tap: Today opens, with no card about the plan", await h.ev("location.hash") === "#today" && !(await h.page.$("#tplcard")) && !(await h.ev("planIsTemplate()")));
  await h.ev(`tDay = dailyIndexFor(start); render()`); await W(h, 300); td = await txt(h, "#view"); await shot(h, "today-start"); check("on the start day Today names the picked session", /Full body A/i.test(td), td.slice(0, 200));
  check("pain from setup is kept as active pain", JSON.stringify(await h.ev("[settings.issues, settings.issueType.knee]")) === '[["knee"],["pain"]]');
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // Change something opens the full builder; the example plan can be kept
  h = await start(); await setup(h, {}, "db", "no"); check("dumbbells: the plan page has only lifts for them", await h.ev(`pb.plan.ses.every(s => s.ex.every(x => kitHas("db", eqOf(x.name))))`));
  await h.page.click("[data-act=pbedit].btn"); await W(h, 500); check("Change something opens the full builder with the same equipment", !!(await h.page.$("[data-act=pbbuild]")) && await h.ev("pb.o.kit") === "db");
  await h.ev(`location.hash = "#train"`); await W(h, 600); await h.page.click("[data-act=tplok]"); await W(h, 700);
  check("Train the example plan: the card goes and Train opens the session", !(await h.page.$("#tplcard")) && !!(await h.page.$("#deck"))); await h.browser.close();

  h = await start(); const own = await setup(h, { split: "own" }); check("own plan: setup asks neither equipment nor pain, and opens Import", !own.includes("kit") && !own.includes("pain") && await h.ev("location.hash") === "#plan/import", own);
  await h.ev(`location.hash = "#today"`); await W(h, 500); check("own plan: Today's card opens Import", await h.page.$eval("#tplcard a.btn", a => a.getAttribute("href")) === "#plan/import"); await h.browser.close();
  h = await start(); const bw = await setup(h, { styles: ["body"] }, "", "no"); check("Calisthenics: no equipment question, bodyweight plan", !bw.includes("kit") && bw.includes("pain") && await h.ev("pb.o.kit") === "bw", bw); await h.browser.close();

  // no card and no change for a person with their own plan or with logged sets
  for (const [who, mut] of [["one own lift", D => { fresh(D); D.prog[3][3] = "My lift"; }], ["one logged set", D => { fresh(D); const v = D.log.find(v => +v[0] === 1); v[7] = "60"; v[8] = "8"; v[9] = "2"; v[29] = "60"; }]]) {
    h = await start({ open: { mut }, ls: { "gl.onboarded": true } }); await W(h, 500); check(`${who}: no card on Today or Train`, !(await h.ev("planIsTemplate()")) && !(await h.page.$("#tplcard"))); await h.browser.close(); }

  // PC
  h = await start({ open: { vp: [1440, 900] } }); await h.ev("showOnboarding()"); await W(h, 1500);
  await h.ev(`Object.assign(ob, ${JSON.stringify(ANS)}); ob.pc = 6; obpApi.obpShow(true); 1`); await W(h, 700);
  const go = () => h.page.$eval("#onboard .op-page:not(.leaving) #obpGo", b => b.disabled);
  check("PC: Continue waits for equipment and pain", await go());
  await h.page.click("[data-pk=kit][data-v=mc]"); await h.page.click("[data-pk=hurt][data-v=yes]"); await W(h, 200); check("PC: Yes needs a place", await go()); await h.page.click("[data-psore=shoulder]"); await W(h, 200); await shot(h, "pc-setup");
  check("PC: Continue opens, and the page has no sideways scroll", !(await go()) && await h.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await h.page.click("#onboard .op-page:not(.leaving) #obpGo"); await W(h, 600);
  const dr = await h.ev(`ls.get("gl.obDraft", {})`); check("PC: the next page keeps equipment and pain for a browser crash", dr.kit === "mc" && dr.hurt === "yes" && String(dr.sore) === "shoulder", dr);
  await h.ev(`ob = null; showOnboarding()`); await W(h, 1200); await h.ev(`ob.pc = 6; obpApi.obpShow(true); 1`); await W(h, 600);
  check("PC: setup opened again shows the same equipment and pain", await h.page.evaluate(() => ["[data-pk=kit][data-v=mc]", "[data-pk=hurt][data-v=yes]", "[data-psore=shoulder]"].every(q => document.querySelector("#onboard .op-page:not(.leaving) " + q)?.classList.contains("on"))));
  await h.ev(`ob.start = isoDay(obStarts()[0]); obpApi.obpShow(true); obFinish(); 1`).catch(() => {}); await W(h, 4500); await shot(h, "pc-plan");
  check("PC: the plan page opens with machines and shoulder pain", /Machines \+ cables/.test(await txt(h, "#view")) && /shoulder/i.test(await txt(h, "#view")) && !(await h.ev("pb.plan.ses.some(s => s.ex.some(x => /shoulder press|overhead press/i.test(x.name)))")));
  await h.page.click("[data-act=pbuse]"); await W(h, 3500); check("PC: one tap puts the plan in the sheet", !(await h.ev("planIsTemplate()")) && /Full body/.test(JSON.stringify(h.sheet.read("Program!C5:C5"))));
  check("PC: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.log("FAIL the test stopped " + String(e.stack).slice(0, 600)); process.exitCode = 1; });
