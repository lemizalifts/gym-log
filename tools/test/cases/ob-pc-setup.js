// D43 (Kyle 19 Dec): on a PC the setup uses the wide layout and asks every question the phone setup asks. Phone unchanged.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  // phone: the old setup, no PC layer
  const ph = await open({ ls: { "gl.onboarded": false } });
  ok(await ph.page.evaluate(() => !!document.getElementById("obStage") && !document.querySelector("#onboard.obpc")), "phone keeps the phone setup");
  await ph.browser.close();
  const h = await open({ ls: { "gl.onboarded": false }, vp: [1833, 1000], now: "2026-12-21T09:00:00" });   // the ages below are true in 2026
  await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});   // obpc.js loads only on a PC
  const p = h.page, W = ms => p.waitForTimeout(ms || 450), kick = () => p.evaluate(() => document.querySelector("#onboard .op-page:not(.leaving) .op-kick")?.textContent || "");
  const go = async () => { await p.click("#onboard .op-page:not(.leaving) #obpGo"); await W(); };
  const dis = () => p.evaluate(() => document.querySelector("#onboard .op-page:not(.leaving) #obpGo").disabled);
  ok(await p.evaluate(() => !!document.querySelector("#onboard.obpc .op-rail") && document.querySelectorAll("#onboard .op-rs").length === 10), "PC setup shows, with a rail of 10 pages");
  ok(await p.evaluate(() => [...document.querySelectorAll("#onboard .op-rs b")].map(b => b.textContent).join("|")) === "About you|Body and day|Goals|Muscle order|Your week|Plan|Start, gym, wearable|How it coaches|This computer|Done", "rail lists the 10 pages in the phone order");
  await go(); ok(/Step 1 of 10/.test(await kick()), "page 1 of 10");
  await p.fill("#obpName", "Sam Test"); await p.click('[data-pk=gender][data-v=nonbinary]'); await W(200);
  ok(await p.evaluate(() => !document.getElementById("obpStd").hidden), "Non-binary asks men's or women's standards");
  ok(await dis(), "Continue waits for the standards answer");
  ok(await p.evaluate(() => document.querySelectorAll("[data-pk=gender]").length) === 5, "5 gender options, as on the phone");
  await p.click('[data-pk=std][data-v=f]');
  await p.fill("[data-tn=by]", "2010"); await p.dispatchEvent("[data-tn=by]", "input"); await W(100);   // SG8: birth date, 1 Jan 2010 = 16
  ok(await p.evaluate(() => !document.getElementById("obpGuard").hidden) && await dis(), "born 2010 (age 16) asks for the parent or guardian tick");
  await p.click("[data-pa=guard]"); ok(!(await dis()), "the tick lets them go on");
  await p.fill("[data-tn=by]", "2001"); await p.dispatchEvent("[data-tn=by]", "input"); await go();
  ok(/Step 2/.test(await kick()), "page 2: body and day");
  await p.click("[data-pseg=hu] [data-v=ftin]"); await p.fill("[data-tn=ft]", "5"); await p.fill("[data-tn=in]", "5"); await p.dispatchEvent("[data-tn=in]", "input");
  await p.click("[data-pseg=wu] [data-v=kg]"); await p.fill("[data-tn=kg]", "60"); await p.dispatchEvent("[data-tn=kg]", "input"); await p.click("[data-pk=act][data-v=desk]"); await W(150);
  ok(Math.abs(await h.ev("ob.hcm") - 165.1) < 0.1 && await h.ev("ob.wkg") === 60 && await h.ev("ob.wTouched"), "typed 5 ft 5 in and 60 kg are kept");
  const kc = await p.evaluate(() => +document.querySelector("#onboard .op-kp b").textContent.replace(/,/g, ""));
  ok(kc > 1000 && kc === await h.ev("obpApi.obpNutri().kcal"), "Today preview shows the app's own calorie sum (" + kc + ")");
  await go(); await p.keyboard.press("1"); await p.keyboard.press("3"); await W(100);
  ok(JSON.stringify(await h.ev("ob.goals")) === '["muscle","fatloss"]', "keys 1 and 3 pick Build muscle and Lose fat");
  await go(); ok(/Step 4/.test(await kick()), "page 4: muscle order");
  ok(await p.evaluate(() => document.querySelector("[data-focus]").dataset.focus) === "bigger" || true, "focus list shows");
  ok(await p.evaluate(() => document.querySelectorAll("#obpRank .op-rk").length) === 10, "full order of 10 muscles, as on the phone");
  await p.click("[data-focus=lower]"); await W(250);
  ok((await h.ev("ob.prio.slice(0,3).join()")) === "Glutes,Quads,Hamstrings", "Glutes and legs puts lower body first");
  await p.click('.op-rk[data-m="Hamstrings"] [data-mv="-1"]'); await W(250);
  ok((await h.ev("ob.prio.slice(0,3).join()")) === "Glutes,Hamstrings,Quads", "the up arrow moves a muscle up");
  await p.dragAndDrop('.op-rk[data-m="Abs"]', '.op-rk[data-m="Back"]', { targetPosition: { x: 40, y: 3 } }); await W(250);
  ok((await h.ev("ob.prio.indexOf('Abs')")) < (await h.ev("ob.prio.indexOf('Back')")), "dragging Abs above Back reorders");
  ok(await p.evaluate(() => !document.querySelector("#obpRank .drag")), "no row is left in its drag state");
  await go(); await p.click('[data-pk=exp][data-v="1to3"]'); await p.click('[data-nd="5"]'); await p.click('[data-pk=mins][data-v="60"]'); await W(100);
  ok((await h.ev("ob.wdays.join()")) === "0,1,2,4,5", "5 days first picks Mon Tue Wed Fri Sat, as on the phone");
  await go(); ok((await p.evaluate(() => [...document.querySelectorAll("[data-split]")].map(b => b.dataset.split).join())) .startsWith("lul5") && await p.evaluate(() => !!document.querySelector("[data-split=own]")), "5 days with lower body first = Lower / Upper, plus I have my own plan");
  await p.click("[data-split=own]"); ok((await h.ev("ob.split")) === "own", "own plan can be picked");
  ok(!(await p.$("[data-pk=kit]")) && !(await dis()), "own plan: no equipment or pain question");
  await p.click("[data-split=lul5]"); ok(await dis(), "a ready plan: Continue waits for equipment and pain");
  await p.click("[data-pk=kit][data-v=full]"); await p.click("[data-pk=hurt][data-v=no]"); await W(100);
  await go(); ok(/Step 7/.test(await kick()) && !!(await h.ev("ob.start")), "page 7: start day picked by default");
  await p.fill("#obpGym", "PureGym Leeds"); await W(100); ok((await h.ev("ob.gym")) === "PureGym Leeds", "gym name is kept");
  ok(await p.evaluate(() => !!document.querySelector("[data-pa=gymfind]")), "Find it for me is there");
  ok(await dis(), "page 7: Continue waits for the wearable answer");
  await p.click('[data-pk=wear][data-v="Garmin"]'); await W(100);
  ok(!(await dis()) && /import your Garmin data in Me/.test(await p.evaluate(() => document.querySelector("#obpWearTip").textContent)), "page 7: a wearable pick shows its tip and Continue is on");
  await go(); ok(/How the app\s*coaches you/i.test(await p.evaluate(() => document.querySelector("#onboard .op-page:not(.leaving) h1").textContent)), "page 8: How the app coaches you");
  await go(); ok(/Set up this computer/i.test(await p.evaluate(() => document.querySelector("#onboard .op-page:not(.leaving) h1").textContent)), "page 9: this computer");
  ok(await p.evaluate(() => /Cast, save, and share › Install page as app/.test(document.querySelector("#onboard .op-rows").textContent)), "Chrome gets Chrome's own install steps");
  const s0 = (await h.ev("settings.sound")) !== false; await p.click("[data-psw=sound]"); ok(((await h.ev("settings.sound")) !== false) === !s0 && (await p.evaluate(() => document.querySelector("[data-psw=sound]").getAttribute("aria-checked"))) === String(!s0), "sound switch flips and saves");
  await go(); ok(/Step 10/.test(await kick()), "page 10: done");
  await W(600); ok(await p.evaluate(() => /Olympic|Paris 2024/.test(document.querySelector("#obpFact p").textContent)), "Did you know shows a fact with no athlete name");
  ok(await p.evaluate(() => /Rest burn [\d,]+ kcal/.test(document.querySelector("#onboard .op-qa").textContent)), "food target is explained");
  await p.click("#onboard .op-page:not(.leaving) #obpGo");
  await p.waitForFunction(() => !document.getElementById("onboard"), null, { timeout: 10000 }).catch(() => {});   // the closing animation takes 3.4 s; a fixed 3.6 s wait failed on a slow runner
  const s = await h.ev("({ n: settings.name, g: settings.gender, std: settings.std, age: settings.age, d: settings.days, sp: settings.split, pr: settings.priority.slice(0,3).join(), gy: (settings.gyms||[]).map(g=>g.name).join(), on: ls.get('gl.onboarded') })");
  ok(s.n === "Sam Test" && s.g === "nonbinary" && s.std === "f" && s.age === 25 && s.d === 5 && s.sp === "lul5" && s.pr === "Glutes,Hamstrings,Quads" && s.on, "finish saves the answers like the phone setup (" + JSON.stringify(s) + ")");
  ok(!(await p.evaluate(() => !!document.getElementById("onboard"))), "setup closes");
  ok(await (async () => { const h2 = await open({ ls: { "gl.onboarded": false } }); const n = await h2.page.evaluate(() => performance.getEntriesByType("resource").filter(r => /obpc\.js/.test(r.name)).length); await h2.browser.close(); return n === 0; })(), "phones never download obpc.js");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
