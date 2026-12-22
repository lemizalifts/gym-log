// Kyle 22 Dec: hunt every route a 13-17 user can reach adult-only things, or a person with no wearable can see wearable data
// (old data, sheet copies, settings flips, shortcut links, keyboard). Each check below failed on main 1.274.0.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const f3 = PROFILES.find(p => p.name === "friend-3wk").opt, own = PROFILES.find(p => p.name === "owner").opt;
const who = (s, o) => Object.assign({}, f3, { ls: { "gl.onboarded": true }, settings: Object.assign({}, f3.settings, { goals: ["muscle"] }, s) }, o || {});
const gate = h => h.ev(`!!document.getElementById("agegate")`);
const wait = h => h.page.waitForTimeout(800);
(async () => {
  let h;
  // W1: a None answer that reached this phone without its hidden-field list (sheet copy, an older app, a new wearable column)
  h = await open(Object.assign({}, own, { settings: { ageOk: { band: "adult" }, dob: "1990-01-01", source: "None", hideF: [] } })); await wait(h);
  const wb = await h.ev(`(() => { location.hash = "#today"; render(); document.querySelectorAll("details.sec").forEach(d => d.open = true); return WEAR_ONLY.filter(c => document.querySelector('#view [data-col="' + c + '"]')); })()`);
  check("wearable None with an empty hidden list: Today shows no wearable boxes", !wb.length, wb);
  await h.browser.close();

  // A1: a birth date in the future (a typo, or a sheet copy) on a 13-17 answer
  h = await open(who({ dob: "2030-01-01", age: 15, ageOk: { band: "teen", guardian: true } })); await wait(h);
  check("future birth date on a 13-17 answer: still under 18, weight and calories hidden", await h.ev(`isTeen() && calmMode()`), await h.ev(`[ageNow(), isTeen(), calmMode()]`));
  check("future birth date: the age check asks for the date again", await gate(h) && await h.page.evaluate(() => !!document.getElementById("ageDob")));
  await h.browser.close();

  // A2: a birth date typed in the sheet as 16/05/2010 is read as a UK date; one the app cannot read at all is asked again
  h = await open(who({ dob: "16/05/2010", ageOk: { band: "adult" } })); await wait(h);
  check("birth date 16/05/2010 from the sheet: read as 16 May 2010, under 18, permission asked", await h.ev(`settings.dob === "2010-05-16" && isTeen() && calmMode()`) && await gate(h), await h.ev(`[settings.dob, isTeen()]`));
  await h.browser.close();
  h = await open(who({ dob: "sometime in 2010", ageOk: { band: "teen", guardian: true } })); await wait(h);
  check("unreadable birth date on a 13-17 answer: still under 18, weight and calories hidden", await h.ev(`isTeen() && calmMode()`), await h.ev(`[ageNow(), isTeen(), calmMode()]`));
  check("unreadable birth date: the age check asks for the date again", await gate(h));
  await h.browser.close();

  // A3: an old answer "18 or over" with a typed age of 16 and no birth date (joined before 20 Dec)
  h = await open(who({ dob: "", age: 16, ageOk: { band: "adult" } })); await wait(h);
  check("typed age 16 with an adult answer: the age check asks for permission", await gate(h) && await h.ev(`settings.ageOk.band === "teen" && !settings.ageOk.guardian`), await h.ev(`settings.ageOk`));
  await h.browser.close();

  // A4: a birth date that gives 12 on a kept 13-17 answer with the tick (another device, or the sheet)
  h = await open(who({ dob: "2014-06-01", ageOk: { band: "teen", guardian: true } })); await wait(h);
  check("birth date gives 12: the age check shows and cannot be passed", await gate(h) && await h.page.evaluate(() => !document.querySelector("#agegate [data-age=go]") || document.querySelector("#agegate [data-age=go]").disabled));
  await h.browser.close();

  // A5: an adult who switched Hide weight and calories Off, then changed the birth date to 16
  h = await open(who({ dob: "1996-06-01", calm: false, ageOk: { band: "adult" } })); await wait(h);
  await h.ev(`(() => { location.hash = "#me/profile"; render(); return 1; })()`); await h.page.waitForTimeout(400);
  await h.ev(`(() => { const i = document.querySelector('#view [data-set="dob"]'); i.value = "2010-06-01"; i.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`); await h.page.waitForTimeout(400);
  check("adult Off switch, then a 16-year-old birth date: Hide weight and calories is On again", await h.ev(`isTeen() && calmMode()`), await h.ev(`[isTeen(), settings.calm]`));
  await h.browser.close();

  // A6: a Lose fat goal kept from before (sheet copy) on a 13-17 answer; and the Today birth-date line
  h = await open(who({ dob: "2010-06-01", goals: ["fatloss", "muscle"], ageOk: { band: "teen", guardian: true } })); await wait(h);
  check("13-17 with a kept Lose fat goal: the goal is removed on open", await h.ev(`settings.goals.join()`) === "muscle", await h.ev(`settings.goals`));
  await h.browser.close();
  h = await open(who({ dob: "", goals: ["fatloss"], ageOk: { band: "adult" } }, { ls: { "gl.onboarded": true, "gl.dobAsked": 0 } })); await wait(h);
  await h.ev(`(() => { location.hash = "#today"; render(); const i = document.getElementById("dobIn"); i.value = "2010-06-01"; i.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`); await h.page.waitForTimeout(400);
  check("Today birth-date line with a 16-year-old date: Lose fat goal removed", !(await h.ev(`settings.goals.includes("fatloss")`)), await h.ev(`settings.goals`));
  await h.browser.close();

  // A7: a shortcut link (#log/80x10) opened while the age check is up must not log a set
  for (const [n, s] of [["no permission tick", { dob: "2010-06-01", ageOk: { band: "teen", guardian: false } }], ["under 13", { dob: "2015-06-01", ageOk: { band: "teen", guardian: false } }]]) {
    h = await open(who(s, { now: "2026-12-14T18:00:00", hash: "#log/80x10@2" })); await h.page.waitForTimeout(2500);
    const logW = h.writes.filter(w => /"Log!/.test(w));
    check(`shortcut link behind the age check (${n}): no set is logged`, await gate(h) && !logW.length, logW.map(w => w.slice(0, 120)));
    await h.browser.close();
  }

  // A8: the keyboard cannot reach the app behind the age check
  h = await open(who({ dob: "2010-06-01", ageOk: { band: "teen", guardian: false } })); await h.page.waitForTimeout(1500);
  const out = [];
  for (let i = 0; i < 20; i++) { await h.page.keyboard.press("Tab"); out.push(await h.page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest("#agegate"))); }
  check("Tab from the age check never lands in the app behind it", out.every(Boolean), out);
  await h.ev(`(settings.ageOk.guardian = true, saveSettings(), ageGate(), 1)`);
  check("after the check closes, the app can be used again", !(await gate(h)) && await h.ev(`!document.getElementById("view").inert && !document.getElementById("tabs").inert`));
  await h.browser.close();

  // A9: settings from another device give a 16-year-old birth date: the age check shows without a reload
  h = await open(who({ dob: "1996-06-01", ageOk: { band: "adult" } })); await wait(h);
  await h.ev(`(async () => { const t = Date.now() + 60000; getRanges = async () => [[["dob", JSON.stringify("2010-06-01"), String(t)], ["ageOk", JSON.stringify({ band: "adult" }), String(t)]], [["1"]]]; await loadSettingsTab(); return 1; })()`); await h.page.waitForTimeout(400);
  check("a 16-year-old birth date from the sheet: the age check asks for permission at once", await gate(h) && await h.ev(`isTeen() && !settings.ageOk.guardian`), await h.ev(`[settings.dob, settings.ageOk]`));
  await h.browser.close();

  // A10: post-session facts never compare a lift with body weight while weight is hidden
  h = await open(who({ dob: "2010-06-01", ageOk: { band: "teen", guardian: true } }, { mut: D => { PROFILES.find(p => p.name === "friend-3wk").opt.mut(D); D.daily.forEach(r => { while (r.length < 10) r.push(""); r[8] = "60"; }); } })); await wait(h);
  check("under 18 with weight hidden: session facts get no body weight", await h.ev(`calmMode() && sessionFacts(rows.filter(loggedSets).slice(0, 3)).bw == null`), await h.ev(`sessionFacts(rows.filter(loggedSets).slice(0, 3)).bw`));
  await h.ev(`(settings.calm = false, saveSettings(), 1)`);
  check("weight switched back on: session facts have the body weight again", await h.ev(`sessionFacts(rows.filter(loggedSets).slice(0, 3)).bw > 30`));
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();


  // T20: a future birth date typed in Me or in the PC setup is refused (the phone setup wheel ends 13 years ago: age-rule.js)
  h = await open(who({ dob: "2010-06-01", ageOk: { band: "teen", guardian: true } })); await wait(h);
  await h.ev(`(() => { location.hash = "#me/profile"; render(); return 1; })()`); await h.page.waitForTimeout(400);
  await h.ev(`(() => { const i = document.querySelector('#view [data-set="dob"]'); i.value = "2030-01-01"; i.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`); await h.page.waitForTimeout(300);
  check("Me: a future birth date is refused and the old one kept", await h.ev(`settings.dob === "2010-06-01" && isTeen()`), await h.ev(`settings.dob`));
  await h.browser.close();
  h = await open(Object.assign({}, PROFILES.find(p => p.name === "new-friend").opt, { vp: [1440, 900] })); await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  await h.ev(`(Object.assign(ob, { name: "Sam", gender: "male" }), ob.pc = 1, obpApi.obpShow(true), 1)`); await h.page.waitForTimeout(600);
  const pcd = await h.page.evaluate(() => { const box = document.querySelector('[data-tn="bd"]')?.closest(".op-tns"); if (!box) return "no box"; const set = (id, v) => { const e = box.querySelector(`[data-tn="${id}"]`); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); };
    set("by", new Date().getFullYear()); set("bm", 12); set("bd", 31); return { bad: box.classList.contains("bad") }; });
  check("PC setup: a birth date later this year is refused", pcd.bad === true || (await h.ev(`ageAt(ob.dob) >= AGE_MIN`)), [pcd, await h.ev(`ob.dob`)]);
  await h.browser.close();


  // T61: flags flipped in the phone's storage (gl.settings): an adult answer and Off switch on a 16-year-old birth date
  h = await open(who({ dob: "2010-06-01", calm: false, ageOk: { band: "adult" } })); await wait(h);
  check("stored adult answer + Off switch on a 16-year-old birth date: age check asks, weight hidden", await gate(h) && await h.ev(`isTeen() && calmMode() && !settings.ageOk.guardian`), await h.ev(`[settings.ageOk, settings.calm]`));
  await h.browser.close();


  // review 1: Hide weight and calories reset on a move to 13-17 reaches the sheet and a second phone
  h = await open(who({ dob: "1996-06-01", calm: false, ageOk: { band: "adult" } })); await wait(h);
  await h.ev(`(setStamp(), setStamp(), location.hash = "#me/profile", render(), 1)`); await h.page.waitForTimeout(400);   // this phone's copy as the sheet has it
  await h.ev(`(() => { const i = document.querySelector('#view [data-set="dob"]'); i.value = "2010-06-01"; i.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`); await h.page.waitForTimeout(400);
  await h.ev(`(setStamp(), 1)`);
  const sent = await h.ev(`[ls.get("gl.setSnap", {}).calm, ls.get("gl.setT", {}).calm]`);
  check("phone A: the Off switch removed by the move to 13-17 is stamped for the sheet", sent[0] === "null" && sent[1] > 1, sent);
  await h.browser.close();
  h = await open(who({ dob: "1996-06-01", calm: false, ageOk: { band: "adult" } })); await wait(h);
  await h.ev(`(async () => { const t = Date.now() + 60000; getRanges = async () => [[["calm", "null", String(t)], ["dob", JSON.stringify("2010-06-01"), String(t)], ["ageOk", JSON.stringify({ band: "teen", guardian: true }), String(t)]], [["1"]]]; await loadSettingsTab(); return 1; })()`); await h.page.waitForTimeout(400);
  check("phone B: reads phone A's rows and hides weight and calories", await h.ev(`isTeen() && calmMode() && settings.calm == null`), await h.ev(`[isTeen(), settings.calm]`));
  await h.browser.close();

  // review 2: setup run again by an adult with the Off switch, answering 16
  h = await open(who({ dob: "1996-06-01", calm: false, ageOk: { band: "adult" } })); await wait(h);
  await h.ev(`(showOnboarding(), Object.assign(ob, { age: 16, dob: "2010-06-01", guard: true, goals: ["muscle"], wdays: [0, 2, 4], mins: 60, exp: "new", act: "some", split: "own", wear: "None" }), obFinish(), 1)`); await h.page.waitForTimeout(3000);
  check("setup run again with age 16: Hide weight and calories is On", await h.ev(`isTeen() && calmMode()`), await h.ev(`[isTeen(), settings.calm]`));
  await h.browser.close();

  // guard: a 29 February birthday turns 18 on 1 March in a year with no 29 February
  h = await open(who({ dob: "2010-06-01", ageOk: { band: "teen", guardian: true } })); await h.page.waitForTimeout(300);
  check("born 29 Feb 2008: 17 on 28 Feb 2026, 18 on 1 Mar 2026", await h.ev(`ageAt("2008-02-29", new Date(2026, 1, 28)) === 17 && ageAt("2008-02-29", new Date(2026, 2, 1)) === 18`));
  await h.browser.close();
})();
