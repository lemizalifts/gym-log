/* Kyle 24 Dec: a part a person turned off shows nowhere, and nothing empty stays in its place. First the faults found that day,
   then a sweep: each big setting off alone, then all off, over every main page. */
const { open, check } = require("../lib.js"), P = n => require("../friends.js").PROFILES.find(p => p.name === n).opt;
const wait = (h, ms) => h.page.waitForTimeout(ms), HIDE = `F_ALL().filter(f => f.length > 1).map(f => f[0])`;
const go = async (h, r) => { await h.page.evaluate(x => { location.hash = "#" + x; }, r); for (let i = 0; i < 14; i++) { await wait(h, 250); if (i && !/Loading…/.test(await h.ev(`document.getElementById("view").innerText`))) break; } };
const start = (now, vp = [390, 844]) => open({ ...P("owner"), vp, now: now + "T09:30:00" }).then(async h => { await wait(h, 700); return h; });
const TRAIN = "2027-01-04", REST = "2027-01-10";
const parts = h => h.ev(`Object.fromEntries([...document.querySelectorAll("#view details.sec[data-sec]")].map(d => [d.dataset.sec, [d.querySelector("summary .sub")?.textContent, d.querySelector(".tick").textContent, d.querySelectorAll(".f").length]]))`);
const T = [
  async () => { for (const [name, vp] of [["phone", [390, 844]], ["PC", [1440, 900]]]) {
    const h = await start(REST, vp), set = async js => { await h.ev(`(${js}, saveSettings(), tDay = null, render(), 1)`); return parts(h); };
    check(`${name}: this is a rest day`, await h.ev("isRestDay()"));
    const none = await h.ev(`(sourceSet("None"), settings.hideF = [], 1)`) && await set("settings.calm = false");
    check(`${name}: the parts name what is in them`, none.morning[0] === "Weight, sleep, how you feel" && none.day[0] === "Food, check-out", none);
    let p = await set(`settings.hideF = F.day.filter(f => f.length > 1).map(f => f[0])`); check(`${name}: every food and check-out box off: protein and stress stay`, p.day && p.day[0] === "Protein, check-out" && p.day[2] === 2 && p.morning, p);
    p = await set(`settings.hideF = ["BE", "BF", "BK"]`); check(`${name}: check-out off: stress stays`, p.day[0] === "Food, check-out", p.day);
    p = await set(`settings.hideF = F.day.filter(f => f.length > 1 && f[0] !== "BK").map(f => f[0])`); check(`${name}: only Notes on, beside the two that stay: Notes do not count`, p.day && p.day[1] === "0/2" && p.day[2] === 3, p.day);
    p = await set(`settings.hideF = ["AZ", "SORE"]`); check(`${name}: readiness and soreness cannot go`, p.morning[0] === "Weight, sleep, how you feel", p.morning);
    p = await set(`settings.hideF = ${HIDE}`); check(`${name}: every box off: only the parts with a box that stays`, Object.keys(p).join() === "morning,day" && p.morning[1] === "0/2" && p.day[1] === "0/2", p);
    check(`${name}: every box off on a rest day is not a complete day`, !await h.ev(`!!document.querySelector(".plancard.alldone")`));
    p = await set(`settings.dayCore = true`); check(`${name}: the same with Core only`, !await h.ev(`!!document.querySelector(".plancard.alldone")`)); await h.ev("(delete settings.dayCore, 1)");
    p = await set(`(sourceSet("Whoop"), settings.hideF = [])`); check(`${name}: with a wearable`, p.morning[0] === "Weight, recovery, sleep, how you feel" && p.day[0] === "Food, strain, check-out", p);
    p = await set(`settings.hideF = F.day.filter(f => f.length > 1).map(f => f[0])`); check(`${name}: every food box off, HRV on: the alcohol mark keeps its place`, p.day && p.day[1] === "0/2" && await h.ev(`!!document.querySelector('[data-sec="day"] .nightfood')`), p.day);
    p = await set(`(settings.hideF = [], settings.calm = true)`); check(`${name}: weight and calories hidden`, p.morning[0] === "Recovery, sleep, how you feel" && p.day[0] === "Protein, strain, check-out", p);
    check(`${name}: no page errors`, !h.errs.length, h.errs); await h.browser.close(); } },
  async () => { const h = await start("2027-01-10"), names = async js => { await h.ev(`(settings.calm = false, settings.hideF = [], settings.goals = ["health"], ${js}, saveSettings(), 1)`); await go(h, "today"); await go(h, "progress/review"); return h.ev(`[...document.querySelectorAll(".rimsn button")].map(b => b.dataset.v.replace(/^Protein.*/, "Protein"))`); };
    const all = ["Protein", "Sleep 7 hours or more", "Weigh in every morning", "mf:fibre"], OFFB = `settings.hideF = ["L", "I", "O", "AC", "AB", "Z"]`;
    check("missions: a mission whose box is off can still be picked", (a => all.every(x => a.includes(x)))(await names(OFFB)));
    await h.page.evaluate(() => document.querySelector('.rimsn button[data-v="Weigh in every morning"]').click()); check("missions: picking it turns its box on, and no other", await h.ev(`!hiddenF("I") && hiddenF("O") && Object.values(settings.rvFocus).includes("Weigh in every morning")`));
    check("missions: a box off hides its mission on Today", await h.ev(`(${OFFB}, settings.hideF.push("Q"), !["Weigh in every morning", "mf:fibre", "mf:caffeine"].some(rvShow) && ["Protein: 150 g a day", "Sleep 7 hours or more", "Protein shake after training", "Log every set"].every(rvShow))`));
    check("missions: hours of sleep cannot go: sleep still counts", await h.ev(`(settings.hideF = ["AC", "AB"], rvShow("Sleep 7 hours or more"))`));
    check("missions: one picked before is not shown", await h.ev(`(settings.hideF = ["I"], settings.rvFocus = { 4: "Weigh in every morning" }, rvFocusLine(4) === "")`) && await h.ev(`(settings.hideF = [], rvFocusLine(4) !== "")`));
    await names(`(settings.hideF = ["I"], settings.rvFocus = { 5: "Weigh in every morning" })`); check("missions: nor on the Sunday review", !await h.ev(`!!document.querySelector(".riprev")`));
    check("missions: no page errors", !h.errs.length, h.errs); await h.browser.close(); },
  async () => { const h = await open({ now: "2027-01-27T10:00:00", hash: "#train", settings: { styles: ["grind"], goals: ["fitness"], age: "30", trMode: "body", grind: { days: 3 } }, ls: { "gl.practiceAsked": 1 }, token: true }); await wait(h, 1500); await h.ev("ttLoad()"); await wait(h, 800);
    await h.page.evaluate(() => { window.__v = 0; Object.defineProperty(navigator, "vibrate", { configurable: true, value: () => { window.__v++; return true; } }); });
    const run = async on => { await h.ev(`(settings.haptics = ${on}, window.__v = 0, ttApi.timerOpen({ fmt: "emom", every: 20, rounds: 2, st: [{ id: "x", n: "Row", a: "" }] }, { warm: false, cool: false }), 1)`); await h.page.clock.runFor(30000); return h.ev("window.__v"); };
    check("round timer: Haptics on buzzes", await run(true) > 0); await h.page.reload(); await wait(h, 1500); await h.ev("ttLoad()"); await wait(h, 800);
    await h.page.evaluate(() => { window.__v = 0; Object.defineProperty(navigator, "vibrate", { configurable: true, value: () => { window.__v++; return true; } }); });
    check("round timer: Haptics off is still", await run(false) === 0); await h.browser.close(); }
];
// Kyle 24 Dec 21:45 and 21:56: the boxes the coach needs, and protein, have no off switch. Hide weight and calories wins for protein
T.push(async () => { const h = await start(TRAIN), CORE = ["AC", "AZ", "BE", "SORE", "L"], ev = js => h.ev(js), chips = async () => { await go(h, "today"); await go(h, "me"); return ev(`[...document.querySelectorAll("[data-act=fieldtog]")].map(b => b.dataset.col)`); };
  const set = js => ev(`(sourceSet("None"), settings.calm = false, settings.hideF = ${HIDE}, ${js}, saveSettings(), tDay = null, render(), 1)`), on = () => ev(`${JSON.stringify(CORE)}.filter(c => !hiddenF(c)).join()`);
  await set("1"); check("core: every box off, the five stay", await on() === CORE.join(), await on()); await go(h, "today");
  const shown = await ev(`[...document.querySelectorAll("#view .f[data-col]")].map(e => e.querySelector("label,.lbl")?.textContent || e.textContent).map(x => x.slice(0, 16))`); check("core: they show on Today", ["Hours of sleep", "Readiness", "Soreness", "Protein", "Stress"].every(w => shown.some(x => x.startsWith(w))) && !shown.some(x => /^(Weight|Calories|Water)/.test(x)), shown);
  let c = await chips(); check("core: Me has no switch for them, and keeps the others", !CORE.some(x => c.includes(x)) && ["I", "K", "P", "BF"].every(x => c.includes(x)), c);
  check("core: Me says which ones stay on", await ev(`/Always on: hours of sleep, readiness, soreness, protein and stress/.test(document.getElementById("view").textContent)`));
  check("core: the old hidden marks stay saved", await ev(`${JSON.stringify(CORE)}.every(c => settings.hideF.includes(c))`));
  await set(`settings.hideF = ["AC", "L"]`); await chips(); check("core: Me does not count them as hidden", !await ev(`/2 hidden/.test(document.getElementById("view").textContent)`));
  await go(h, "today"); await ev(`(document.querySelector('[data-act=skiprest][data-sec="morning"]').click(), 1)`); await wait(h, 400);
  check("core: Not today still skips them", await ev(`skippedF(tDay ?? dailyIndexFor(today0()), "AC")`));
  await set("settings.calm = true"); check("core: weight and calories hidden: protein can be off, weight stays hidden", await on() === "AC,AZ,BE,SORE" && await ev(`hiddenF("I") && hiddenF("K")`), await on());
  check("core: then the protein mission is off too, sleep is not", await ev(`!rvShow("Protein: 150 g a day") && rvShow("Sleep 7 hours or more")`));
  c = await chips(); check("core: and protein has its switch back", c.includes("L") && !c.includes("AC") && !c.includes("I"), c);
  await set(`(settings.goals = ["health"], settings.hideF = ["L"])`); await go(h, "today"); await go(h, "progress/review"); await ev(`([...document.querySelectorAll(".rimsn button")].find(b => /^Protein/.test(b.dataset.v)).click(), settings.calm = true, 1)`);
  check("core: a protein mission picked clears the old mark, so it stays when weight and calories are hidden", await ev(`!hiddenF("L")`));
  await set(`(delete settings.calm, settings.dob = dobFromAge(16), settings.age = 16, settings.ageOk = { band: "teen", guardian: true })`); check("core: age 16: weight and calories stay hidden", await ev(`u18() && hiddenF("I") && hiddenF("K") && !hiddenF("AZ")`));
  check("core: no page errors", !h.errs.length, h.errs); await h.browser.close(); });
T.push(async () => { const h = await start(TRAIN); await h.ev(`(settings.motion = "less", saveSettings(), applyTheme(), render(), 1)`); const tops = [];
  for (const r of ["progress/overview", "progress/body", "plan/week", "today"]) { await go(h, r); tops.push(await h.ev(`(() => { const y = [...document.querySelectorAll("#top .tr .iconbtn, #top .tr .avatar")].filter(e => e.getClientRects().length).map(e => { const b = e.getBoundingClientRect(); return b.top + b.height / 2; }); return Math.round(Math.max(...y) - Math.min(...y)); })()`)); }
  check("motion off: the buttons at the top stay on one row", tops.every(x => x < 12), tops); await h.browser.close(); });
/* The sweep: each need in tools/test/settings-map.js off alone, then all off. On a PC, Me shows every section at once, with
   the words that explain each setting: no word check there. A new page goes in PAGES (settings-list.js fails without it). */
const { OFF: NEED, PAGES } = require("../settings-map.js");
const ALL = `(sourceSet("None"), Object.assign(settings, { calm: true, cardioPlan: false, goals: ["muscle"], nutri: "", issues: [], styles: [], coach: "", name: "", priority: [], gyms: [], gymGeo: false, sound: false, haptics: false, motion: "less" }), ["pl", "cplan", "issueType", "gymMain", "gymAt", "stepGoal", "height", "weight", "gender", "std", "figure"].forEach(k => delete settings[k]), settings.hideF = ${HIDE})`;
const OFF = [...Object.entries(NEED).map(([n, [js, w]]) => ["need " + n, js, [w]]), ["everything off", ALL, [NEED.wearable[1], NEED.body[1], NEED.cardio[1], NEED.meet[1], NEED.injury[1], NEED.gym[1], NEED.coach[1]]]];
// a part with nothing in it, or a page wider than the screen
const LOOK = `(() => { const v = document.getElementById("view"), vis = e => { const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 1; }, has = e => (e.innerText || "").trim() || e.querySelector("img,svg,canvas,input,button,select,textarea"), out = [];
  v.querySelectorAll("details").forEach(d => { d.open = true; }); for (const d of v.querySelectorAll("details:not(.mlite,.cue)")) if (vis(d) && ![...d.children].some(c => c.tagName !== "SUMMARY" && vis(c) && has(c))) out.push("empty: " + d.innerText.slice(0, 40));
  for (const c of v.querySelectorAll(".card,.tnode")) if (vis(c) && !has(c)) out.push("empty box: " + c.className); if (document.documentElement.scrollWidth > innerWidth + 1) out.push("too wide"); if (/undefined|\\bNaN\\b|\\[object/.test(v.innerText)) out.push("bad text"); return [out, v.innerText + "\\n" + [...v.querySelectorAll("input:not([type=file])")].map(e => e.value).join("\\n")]; })()`;
for (const [name, off, words, vp] of [["everything on", "1", []], ...OFF, ["Calisthenics, everything off", `(${ALL}, settings.styles = ["body"], settings.trMode = "body")`, OFF[OFF.length - 1][2]], ["PC, everything off", ALL, OFF[OFF.length - 1][2], [1440, 900]]]) T.push(async () => { const h = await start(TRAIN, vp); await h.ev(`(D.tape = [["1", "2026-12-14", "Waist", "84", "84", "84", "84"]], settings.goals = ["muscle", "fatloss", "strength", "cardio"], settings.cardioPlan = true, settings.nutri = "auto", settings.calm = false, settings.pl = { date: "2027-03-20", name: "Test meet", goal: {} }, settings.issues = ["knee"], settings.issueType = { knee: "pain" }, settings.coach = "ABC123", settings.gyms = [], addGym("Home gym"), addGym("Town gym"), settings.gymMain = "g1", ${off}, saveSettings(), nutriApply(), render(), 1)`); const bad = [], seen = [];
  for (const r of PAGES) { await go(h, r); const [out, t] = await h.ev(LOOK); if (t.trim().length < 100 || /Loading…/.test(t)) bad.push(r + ": the page did not draw"); seen.push(t); bad.push(...out.map(x => r + ": " + x), ...(vp && /^me/.test(r) ? [] : t.split("\n")).filter(l => words.some(w => w.test(l))).map(l => r + ": " + l.trim().slice(0, 90))); }
  if (/^Cal/.test(name)) check("Calisthenics: its own Progress page is in the run", await h.ev(`progSubs()[0][0] === "tt"`));
  if (off === "1") { const dead = Object.keys(NEED).filter(n => !seen.some(t => t.split("\n").some(l => NEED[n][1].test(l)))); check("everything on: the words of each need do show somewhere", !dead.length, dead); }
  check(`${name}: nothing of it shows on ${PAGES.length} pages, and nothing is empty`, !bad.length, bad.slice(0, 8)); check(`${name}: no page errors`, !h.errs.length, h.errs); await h.browser.close(); });
(async () => { const Q = T.slice(); await Promise.all([0, 1, 2, 3].map(async () => { while (Q.length) { const f = Q.shift(); try { await f(); } catch (e) { check("a part of the test ran", false, String(e).slice(0, 300)); } } })); })();
