// Kyle 20 Dec (setting audit SG1-SG6): each setting changes what it says, and a state that is off does not show.
// SG1 lb and st body weight (sheet stays kg); SG2 a rest day with cardio planned names the cardio on Today and
// Train; SG3 the cardio plan uses the person's own step goal; SG5 the state checkers; SG6 wearable patch notes only with a wearable.
const { open, check, until } = require("../lib.js"), F = require("../friends.js");
const txt = `(document.querySelectorAll("details").forEach(d => d.open = true), document.getElementById("view").innerText)`;
const go = async (h, r, w = 700) => { await h.page.evaluate(r => location.hash = "#" + r, r); await h.page.waitForTimeout(w); return h.ev(txt); };
(async () => {
  // a friend with Get fitter, lifting Mon Wed Fri: Tuesday is a rest day with cardio planned
  const h = await open(Object.assign({}, F.PROFILES.find(p => p.name === "friend-excel").opt, { now: "2027-01-04T09:30:00" }));
  await h.page.waitForTimeout(500); await F.onboard(h, { goals: ["fitness", "muscle"], wdays: [0, 2, 4] }); await h.page.waitForTimeout(1200); await F.importPlan(h, 0);
  await h.ev(`(settings.cardioPlan = true, saveSettings(), 1)`);
  await h.page.clock.setFixedTime(new Date("2027-01-05T09:30:00")); await h.ev(`(tDay = null, 1)`);
  await go(h, "plan/cardio", 1200); await go(h, "today"); await until(h, `restKind() === "rest-cardio" && /Cardio today/.test(document.getElementById("view").innerText)`); let t = await h.ev(txt);
  check("SG2: rest day with cardio planned: restKind is rest-cardio", await h.ev("restKind()") === "rest-cardio");
  check("SG2: Today names the planned cardio", /Cardio today: [a-z ]+, \d+ min/.test(t), (t.match(/Cardio today[^\n]*/) || [""])[0]);
  check("SG2: no sleeping Z on the Train tab on a cardio day", !(await h.ev(`document.querySelector('#tabs a[data-r="train"]').classList.contains("iced")`)));
  t = await go(h, "train"); check("SG2: Train shows the cardio card", /Cardio today/i.test(t) && /Log cardio/i.test(t));
  await h.ev(`(settings.cardioPlan = false, delete settings.cplan, settings.goals = ["muscle"], saveSettings(), render(), 1)`); t = await go(h, "today");
  check("SG2: without a cardio plan the rest day says nothing about cardio", await h.ev("restKind()") === "rest" && !/Cardio today/.test(t));
  await h.page.clock.setFixedTime(new Date("2027-01-04T09:30:00")); await h.ev(`(tDay = null, 1)`); t = await go(h, "today");
  check("SG5: a training day is train", await h.ev("restKind()") === "train" && await h.ev("isTrainDay() && !isRestDay()"));
  // SG3
  await h.ev(`(settings.cardioPlan = true, settings.goals = ["fitness", "muscle"], settings.stepGoal = 12000, saveSettings(), 1)`); t = await go(h, "plan/cardio", 1000);
  check("SG3: the cardio plan uses the person's own step goal", /Aim for 12,000 a day, your own goal/.test(t), (t.match(/Aim for[^\n]*/) || [""])[0]);
  await h.ev(`(delete settings.stepGoal, saveSettings(), 1)`); await go(h, "plan", 300); t = await go(h, "plan/cardio", 800);
  check("SG3: with no goal set it gives the research range", /Aim for 7,000-8,000 a day/.test(t));
  // SG6
  await h.ev(`(sourceSet("None"), 1)`);
  await h.ev(`patchLoad()`);   // patch notes load from patch-notes.json when Me opens (21 Dec)
  check("SG6: no wearable: no Paste stats or Whoop notes", await h.ev(`patchList().every(n => !WEAR_NOTE.test(n[2])) && patchSum().every(x => !WEAR_NOTE.test(x))`));
  check("SG6: the summary line keeps the rest of its news", await h.ev(`patchSum().some(x => /your day as a timeline with a count in each box, a short guide on each page that the \\? button shows again\\./.test(x))`));
  await h.ev(`(sourceSet("Whoop"), 1)`); check("SG6: with Whoop the notes show", await h.ev(`patchList().some(n => /Paste stats/.test(n[2]))`));
  // SG5: each checker follows its setting
  const flip = async (set, expr) => h.ev(`(() => { ${set}; return ${expr}; })()`);
  check("SG5: isFemale / isMale", await flip(`settings.gender = "female"`, "isFemale() && !isMale()") && await flip(`settings.gender = "male"`, "isMale() && !isFemale()"));
  check("SG5: isTeen follows the age", await flip(`settings.dob = dobFromAge(16)`, "isTeen()") && await flip(`settings.dob = dobFromAge(30)`, "!isTeen()"));
  check("SG5: hasMeet, isIll, hasInjury, nutriAuto, hasStepGoal", await flip(`settings.pl = { date: "2027-03-20" }; settings.ill = { from: isoDay(today0()) }; settings.issues = ["knee"]; settings.nutri = "auto"; settings.stepGoal = 9000`, "hasMeet() && isIll() && hasInjury() && nutriAuto() && hasStepGoal()")
    && await flip(`delete settings.pl; delete settings.ill; settings.issues = []; settings.nutri = ""; delete settings.stepGoal`, "!hasMeet() && !isIll() && !hasInjury() && !nutriAuto() && !hasStepGoal()"));
  // SG1: lb and st body weight on Today, Progress and Me; typed lb saved as kg
  await h.ev(`(D.daily[dailyIndexFor(today0())][colIdx("I")] = "80", 1)`);
  for (const [u, want] of [["lb", "176.4"], ["st", "12,8"]]) {
    await h.ev(`(settings.units = { h: "ftin", w: "${u}" }, saveSettings(), render(), 1)`); await go(h, "today");
    check(`SG1 ${u}: Today shows 80 kg as ${want}`, await h.ev(`[...document.querySelectorAll('#view [data-col="I"] input')].map(e => e.value).join(",")`) === want);
    t = await go(h, "progress/body"); check(`SG1 ${u}: Progress › Body has no kg`, /7-day avg lb|(?:lb|st), 7-day average/.test(t) && !/\d kg\b/.test(t), (t.match(/.{20}\d kg\b/g) || []).slice(0, 2));
  }
  await h.ev(`(settings.units = { h: "ftin", w: "lb" }, saveSettings(), 1)`); await go(h, "today");
  await h.page.evaluate(() => { const e = document.querySelector('[data-wu="lb"]'); e.value = "180"; e.dispatchEvent(new Event("change", { bubbles: true })); }); await h.page.waitForTimeout(400);
  check("SG1: 180 lb typed is saved as 81.65 kg", String(await h.ev(`pending.I ?? dval(tDay, "I")`)) === "81.65");
  await h.page.evaluate(() => { const e = document.querySelector('[data-wu="lb"]'); e.value = "abc"; e.dispatchEvent(new Event("change", { bubbles: true })); }); await h.page.waitForTimeout(300);
  check("SG1: a typo does not wipe the weight", String(await h.ev(`pending.I ?? dval(tDay, "I")`)) === "81.65");
  check("SG1: kg users see kg", await flip(`settings.units = { h: "cm", w: "kg" }`, `bwTxt(80) === "80 kg" && unitOf("Bench press") === "kg"`));
  // loads keep the unit of each machine (past logs are kg); lb loads by default wait for Kyle's pick (SG9)
  check("SG1: the weight unit does not relabel loads", await flip(`settings.units = { h: "ftin", w: "lb" }`, `unitOf("Bench press") === "kg"`));
  await h.ev(`(settings.units = { h: "ftin", w: "st" }, 1)`);
  check("SG1 st: '12 4', '12.5' and '176' are read as stones and pounds", await h.ev(`[bwFromIn("12 4"), bwFromIn("12.5"), bwFromIn("176")].join()`) === "78.02,79.38,79.83");
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
