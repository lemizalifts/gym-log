/* Setting hunters. Each hunter is a friend profile (or a persona after the real setup). It turns one setting or state on and
   off, reads every page (and Today and Train on each day of the week), and saves the text of each page per state.
   tools/test/hunt-report.js then diffs ON against OFF: a setting that changes nothing, or a word that stays when it is off.
   Run: node tools/test/hunt.js [base ...]   Output: /tmp/fr/hunt-<base>.json (HUNT_OUT sets the folder).
   Bases: owner, friend-3wk, friend-excel (every toggle, about 18 min each) and the 18 personas (their own setup, rest days).
   SET=2 runs the Me page chips instead; ONLY=a,b runs some toggles; FROM=x starts at toggle x and keeps the earlier ones. */
const { open } = require("./lib.js"), { PROFILES, ROUTES, onboard, importPlan } = require("./friends.js"), fs = require("fs");
// personas.js runs its week on require, so its list is read from the file
const PERSONAS = (src => eval(src.slice(src.indexOf("exports.PERSONAS = ") + 19, src.indexOf("];", src.indexOf("exports.PERSONAS")) + 1)))(fs.readFileSync(__dirname + "/personas.js", "utf8"));
const pr = n => PROFILES.find(p => p.name === n), OUT = process.env.HUNT_OUT || "/tmp/fr";
const WEEK = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"];   // Mon..Sun of block week 4
const MON = "T09:30:00";
// js runs inside the app; "S" is settings. Each toggle: [key, what, onJs, offJs]
const TOGGLES = [
  ["wearable", "picked a wearable (Whoop) / None", `sourceSet("Whoop")`, `sourceSet("None")`],
  ["female", "sex female / male", `Object.assign(settings, { gender: "female", std: "f", figure: "f" })`, `Object.assign(settings, { gender: "male", std: "m", figure: "m" })`],
  ["nonbinary", "sex non-binary (std unset) / male", `Object.assign(settings, { gender: "nonbinary", std: "", figure: "n" })`, `Object.assign(settings, { gender: "male", std: "m", figure: "m" })`],
  ["teen", "age 16 / age 30", `Object.assign(settings, { age: 16, dob: dobFromAge(16), ageOk: { band: "teen", guardian: true, at: "2026-12-18" } })`, `Object.assign(settings, { age: 30, dob: dobFromAge(30), ageOk: { band: "adult", guardian: false, at: "2026-12-18" } })`],
  ["age60", "age 65 / age 30", `settings.age = 65; settings.dob = dobFromAge(65)`, `settings.age = 30; settings.dob = dobFromAge(30)`],
  ["calm", "calm mode on / off", `settings.calm = true`, `settings.calm = false`],
  ["cardioPlan", "cardio plan on (cardio goal) / Not now", `Object.assign(settings, { cardioPlan: true, goals: [...new Set([...(settings.goals || []), "cardio"])] })`, `Object.assign(settings, { cardioPlan: false, goals: (settings.goals || []).filter(g => !["cardio", "fitness", "health"].includes(g)) }); delete settings.cplan`],
  ...["muscle", "strength", "fatloss", "cardio", "fitness", "health", "mobility", "sport"].map(g =>
    ["goal-" + g, "goal " + g + " ticked / not ticked", `settings.goals = [...new Set([...(settings.goals || []), "${g}"])]`, `settings.goals = (settings.goals || []).filter(x => x !== "${g}"); if (!settings.goals.length) settings.goals = ["${g === "muscle" ? "strength" : "muscle"}"]`]),
  ["nutri", "calories worked out by the app / not", `settings.nutri = "auto"`, `delete settings.nutri`],
  ["pl", "powerlifting meet set / none", `settings.pl = { date: "2027-03-20", name: "Test meet", goal: {} }`, `delete settings.pl`],
  ["trStr", "training mode strength / lift", `settings.trMode = "str"`, `settings.trMode = "lift"`],
  ["trCardio", "training mode cardio / lift", `settings.trMode = "cardio"`, `settings.trMode = "lift"`],
  ["ill", "marked ill / not", `settings.ill = { from: isoDay(today0()), kind: "body" }`, `delete settings.ill`],
  ["issues", "injury set (knee) / none", `Object.assign(settings, { issues: ["knee"], issueType: { knee: "pain" } })`, `Object.assign(settings, { issues: [] })`],
  ["lb", "units lb / kg", `settings.units = { h: "ftin", w: "lb" }; settings.histUnit = "lb"`, `settings.units = { h: "cm", w: "kg" }; settings.histUnit = "kg"`],
  ["stone", "units st / kg", `settings.units = { h: "ftin", w: "st" }`, `settings.units = { h: "cm", w: "kg" }`],
  ["styles-cal", "training style calisthenics / none", `settings.styles = ["body"]`, `settings.styles = []`],
  ["styles-pl", "training style powerlifting (Iron) / none", `settings.styles = ["iron"]`, `settings.styles = []`],
  ["dayCore", "core every day on / off", `settings.dayCore = true`, `settings.dayCore = false`],
  ["gyms", "two gyms + location / none", `settings.gyms = []; addGym("Home gym"); addGym("Town gym"); settings.gymMain = "g1"; settings.gymGeo = true`, `settings.gyms = []; delete settings.gymMain; settings.gymGeo = false`],
  ["stepGoal", "step goal 12000 / none", `settings.stepGoal = 12000`, `delete settings.stepGoal`],
  ["exp-new", "experience new / 3+ years", `settings.exp = "start"`, `settings.exp = "3plus"`],
  ["leaveBy", "leave-by time set / none", `settings.leaveBy = { day: isoDay(today0()), t: "10:30" }`, `delete settings.leaveBy`],
];
// second set: the Me page chips with their real values (look and feel settings compare the page's classes and styles)
const TOGGLES2 = [
  ["strict-careful", "coach style Careful / Auto", `settings.strict = "careful"`, `settings.strict = ""`],
  ["strict-push", "coach style Push / Auto", `settings.strict = "push"`, `settings.strict = ""`],
  ["motion-less", "motion Less / Auto", `settings.motion = "less"`, `settings.motion = ""`],
  ["ts-xl", "text size Larger / Standard", `settings.ts = "xl"`, `settings.ts = ""`],
  ["contrast", "contrast More / Standard", `settings.contrast = "more"`, `settings.contrast = ""`],
  ["cv", "colour vision mode 2 / standard", `settings.cv = CV_MODES[1][0]`, `settings.cv = CV_MODES[0][0]`],
  ["theme", "theme dark / light", `settings.theme = "dark"`, `settings.theme = "light"`],
  ["accent", "accent 2nd / nut", `settings.accent = Object.keys(ACCENTS || {})[1] || "nut"`, `settings.accent = "nut"`],
  ["topgap", "top gap 30 / 0", `settings.topgap = 30`, `settings.topgap = 0`],
  ["fatPct", "fat 35% / Auto", `settings.fatPct = "35"; settings.nutri = "auto"`, `settings.fatPct = ""; settings.nutri = "auto"`],
  ["dayEnd", "day ends 4 AM / midnight", `settings.dayEnd = "4"`, `settings.dayEnd = ""`],
  ["errReports", "error reports on / off", `settings.errReports = "1"`, `settings.errReports = ""`],
  ["coachCode", "coach code set / none", `settings.coach = "ABC123"`, `settings.coach = ""`],
  ["figure-n", "body figure no hair / male", `settings.figure = "n"`, `settings.figure = "m"`],
  ["std-f", "standards women's / men's (gender kept)", `settings.std = "f"`, `settings.std = "m"`],
  ["activity", "activity hard / desk", `settings.activity = "hard"`, `settings.activity = "desk"`],
  ["priority", "priority glutes first / chest first", `settings.priority = ["Glutes", "Quads", "Hamstrings"]`, `settings.priority = ["Chest", "Back", "Shoulders"]`],
  ["wdays", "week Mon Wed Fri / Mon-Sat", `settings.wdays = [0, 2, 4]`, `settings.wdays = [0, 1, 2, 3, 4, 5]`],
  ["hideF", "fields hidden (Steps AX, Water P) / none", `settings.hideF = [...new Set([...(settings.hideF || []), "AX", "P"])]`, `settings.hideF = (settings.hideF || []).filter(c => c !== "AX" && c !== "P")`],
  ["mins", "session length 45 / 90", `settings.mins = 45`, `settings.mins = 90`],
];
const snapText = `(() => { document.querySelectorAll("details").forEach(d => d.open = true);
  const t = ["top", "banner", "view"].map(id => (document.getElementById(id) || {}).innerText || "").join("\\n");
  const tabs = [...document.querySelectorAll("#tabs a")].map(a => a.dataset.r + ":" + a.className).join(" ");
  const de = document.documentElement; return { t, tabs, cls: de.className + " " + [...de.attributes].map(a => a.name + "=" + a.value).join(" ") + " " + [...document.body.attributes].map(a => a.name + "=" + a.value).join(" ") }; })()`;
async function snap(h, label) {
  const out = {}, go = async r => { await h.page.evaluate(r => location.hash = "#" + r, r); await h.page.waitForTimeout(180); };
  for (const r of ROUTES.filter(r => r !== "today" && r !== "train")) { await go(r); out[r] = await h.ev(snapText); }
  for (const d of WEEK) {
    await h.page.clock.setFixedTime(new Date(d + MON)); await h.ev(`(tDay = null, 1)`);
    await go("plan"); await go("today"); out["today@" + d] = await h.ev(snapText);
    await go("train"); out["train@" + d] = await h.ev(snapText);
  }
  await h.page.clock.setFixedTime(new Date(WEEK[0] + MON)); await h.ev(`(tDay = null, 1)`);
  return out;
}
async function setState(h, js) { await h.ev(`(() => { ${js}; saveSettings(); try { applyTheme(); } catch (e) {} try { nutriApply(); } catch (e) {} try { digest(); } catch (e) {} render(); return 1; })()`);   /* the same calls the Me page chips make */ await h.page.waitForTimeout(150); }
async function runBase(name, opt, setup, toggles = process.env.SET === "2" ? TOGGLES2 : TOGGLES) { if (process.env.SET === "2") name += "-set2"; if (process.env.TAG) name += "-" + process.env.TAG;
  const h = await open(Object.assign({}, opt, { now: WEEK[0] + MON }));
  await h.page.waitForTimeout(500); if (setup) await setup(h);
  const base = await h.ev(`JSON.parse(JSON.stringify(settings))`), res = { name, base, states: {}, errs: [] };
  h.page.on("pageerror", e => res.errs.push(String(e).slice(0, 200)));
  const reset = `Object.keys(settings).forEach(k => delete settings[k]); Object.assign(settings, ${JSON.stringify(base)})`;
  const prev = process.env.FROM && fs.existsSync(`${OUT}/hunt-${name}.json`) ? JSON.parse(fs.readFileSync(`${OUT}/hunt-${name}.json`)) : null; if (prev) Object.assign(res.states, prev.states);
  const save = () => { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/hunt-${name}.json`, JSON.stringify(res)); };
  let skip = !!process.env.FROM;
  for (const [k, what, on, off] of toggles) {
    if (skip && k !== process.env.FROM) continue; skip = false; if (process.env.ONLY && !process.env.ONLY.split(",").includes(k)) continue;
    const t0 = Date.now(); try {
    await setState(h, reset + ";" + off); const OFF = await snap(h);
    await setState(h, reset + ";" + on); const ON = await snap(h);
    res.states[k] = { what, on: ON, off: OFF }; save(); } catch (e) { res.errs.push(k + " CRASH " + String(e.message).slice(0, 300)); console.log(name, k, "CRASH", String(e.message).slice(0, 200)); }
    console.log(name, k, Math.round((Date.now() - t0) / 1000) + "s", res.errs.length ? "errs " + res.errs.length : "");
  }
  // rest-day checkers: no cardio, with cardio planned
  await setState(h, reset); res.restDay = await snap(h);
  await setState(h, reset + `; Object.assign(settings, { cardioPlan: true, goals: [...new Set([...(settings.goals || []), "cardio"])] })`); res.restCardio = await snap(h);
  res.errs.push(...h.errs); await h.browser.close();
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(`${OUT}/hunt-${name}.json`, JSON.stringify(res));
}
const BASES = {
  owner: () => runBase("owner", pr("owner").opt),
  "friend-3wk": () => runBase("friend-3wk", pr("friend-3wk").opt, h => onboard(h)),
  "friend-excel": () => runBase("friend-excel", pr("friend-excel").opt, async h => { await onboard(h); await importPlan(h, 3); }),
};
// personas: the real setup with their answers (the same loop as personas.js), their own 3-day plan imported, then their settings as they are
async function personaSetup(h, P) {
  const ans = { kit: "full", hurt: "no", name: P.n.split("-")[0], gender: P.gender, age: P.age, goals: P.goals, exp: P.exp, wdays: P.wd, mins: P.mins, act: P.act, hu: (P.units || ["cm"])[0], wu: (P.units || [0, "kg"])[1], hcm: P.h, wkg: P.w, wTouched: true, start: "", guard: P.age < 18, split: "", wear: "None", std: P.gender === "female" ? "f" : P.gender === "male" ? "m" : "m" };
  for (let i = 0; i < 45; i++) {
    const st = await h.ev("typeof ob !== 'undefined' && ob ? (ob.pc != null ? 'pc' + ob.pc : OB[ob.step]) : null"); if (!st) break;
    await h.ev(`Object.assign(ob, ${JSON.stringify(ans)}, { goals: ${JSON.stringify(P.goals)}, start: ob.start || (ob.wdays.length && obStarts()[0] ? isoDay(obStarts()[0]) : ""), split: ob.split || "" })`);
    if (st === "focus") await h.ev(`ob.focus = obFocusList()[0][0]; ob.prio = obFocusList()[0][3].slice()`);
    if (st === "split" || /pc/.test(st)) await h.ev(`ob.split = ob.split || (splitRecs(ob.exp, ob.wdays.length, ob.mins, ob.prio)[0] || [])[0] || ""`);
    let go = await h.page.evaluate(() => { const b = document.querySelector("#onboard .op-page:not(.leaving) #obpGo") || document.getElementById("obGo"); if (!b) return "none"; if (b.disabled) return "disabled"; if (b.hidden) return "hidden"; b.click(); return "ok"; });
    if (go === "hidden") { await h.ev("obFoot(); obValid() && obGo(1)"); go = "ok"; }
    if (go !== "ok") { console.log(P.n, "setup stuck on", st, go); break; }
    await h.page.waitForTimeout(st === "done" || st === "pc10" ? 4000 : 420);
  }
  await h.page.waitForTimeout(1200); try { await importPlan(h, 3); } catch (e) { console.log(P.n, "import", JSON.stringify(e.message).slice(0, 300)); }
}
for (const P of PERSONAS) BASES[P.n] = () => runBase(P.n, Object.assign({}, pr("friend-excel").opt, { vp: [390, 844] }), h => personaSetup(h, P), []);
(async () => { const want = process.argv.slice(2); for (const n of (want.length ? want : Object.keys(BASES))) { try { await BASES[n](); } catch (e) { console.log("BASE FAIL", n, e.message, String(e.stack).split("\n").slice(0, 4).join(" < ")); } } })();
