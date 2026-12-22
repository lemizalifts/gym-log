// RW120 (Kyle 20 Dec 18:16): holding Today, Progress or Plan gives shortcuts that open a task, not a place to scroll to.
// Adult: Today = Log weight, Log protein, Start session; Progress = Measure, Baseline vs now, Pick a focus; Plan = Add an exercise,
// Change today, Edit plan. Under 18 (or Hide weight and calories): Today = Start session, Check-out, Water; Progress has no Measure.
// Also: under 18 the app never shows alcohol (no "+ Add alcohol today", no Alcohol chip), even with a wearable on.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const OWNER = PROFILES.find(p => p.name === "owner").opt;   // 3 weeks logged, wearable data, a session today (Wed 6 Jan, week 4)
const LS = { "gl.holdDone": 1, "gl.holdHint": 1, "gl.privacySeen": "2099-01-01", "gl.gymAsk": "2027-01-06", "gl.trHoldHint": 1 };
const who = (age, vp) => Object.assign({}, OWNER, { ls: LS, vp, settings: Object.assign({}, OWNER.settings || {}, age < 18 ? { age, dob: `${2026 - age}-06-01`, ageOk: { band: "teen", guardian: true } } : { age, ageOk: { band: "adult" } }) });
const names = (h, r) => h.ev(`(holdOpen(document.querySelector("#tabs a[data-r=${r}]")), [...document.querySelectorAll(".holdm a")].map(a => a.textContent.trim()))`);
const shut = h => h.page.evaluate(() => { document.querySelectorAll(".sheet.on").forEach(e => e.classList.remove("on")); window.__ev("holdClose(); pick = null"); });
// what each shortcut must have opened
const OPENED = {
  "Log weight": `location.hash === "#today" && document.activeElement?.dataset.col === "I" && document.querySelector('#view details.sec[data-sec="morning"]').open`,
  "Log protein": `location.hash === "#today" && document.activeElement?.dataset.col === "L" && document.querySelector('#view details.sec[data-sec="day"]').open`,
  "Water": `location.hash === "#today" && document.activeElement?.dataset.col === "P"`,
  "Check-out": `location.hash === "#today" && !!document.activeElement?.closest('.f[data-col="BE"]')`,
  "Start session": `location.hash === "#train" && week === planFor(today0()).week && day === planFor(today0()).code`,
  "Measure": `location.hash === "#progress/body" && !!document.querySelector("#tapesheet.on")`,
  "Baseline vs now": `location.hash.startsWith("#progress") && !!document.querySelector("#compare.on")`,
  "Pick a focus": `location.hash === "#progress/review" && !!document.activeElement?.closest('.rix[data-ri="10"]')`,
  "Add an exercise": `location.hash === "#train" && !!document.querySelector("#picker.on") && day === planFor(today0()).code`,
  "Change today": `location.hash === "#today" && !!document.activeElement?.closest("#view .illask")`,
  "Edit plan": `location.hash.startsWith("#plan") && !!document.querySelector("#pled.on")`
};
const tapAll = async (h, tag, r) => { const list = await names(h, r); await h.ev("(holdClose(), 1)");
  for (const [i, t] of list.entries()) {
    await h.page.evaluate(r => { location.hash = r === "today" ? "#plan" : "#today"; }, r); await h.page.waitForTimeout(350);   // start from another tab
    await names(h, r); await h.page.waitForTimeout(400); await h.page.locator(".holdm a").nth(i).click(); await h.page.waitForTimeout(1000);
    check(`${tag}: ${t} opens its task`, !!(await h.ev(OPENED[t])), await h.page.evaluate(() => ({ hash: location.hash, focus: document.activeElement?.outerHTML.slice(0, 80) })));
    await shut(h); } };
const alc = async h => { await h.page.evaluate(() => { location.hash = "#today"; }); await h.page.waitForTimeout(400);
  return h.ev(`(() => { tDay = null; render(); document.querySelectorAll("#view details.sec").forEach(d => d.open = true);
    return { link: !!document.querySelector('#view [data-rec="alcnext"]'), chip: !!document.querySelector('#view [data-rec="alc"]'), words: /alcohol|drink/i.test(document.querySelector("#view").innerText), wear: hasWearable() }; })()`); };
const mark = h => h.ev(`(() => { const t = dailyIndexFor(today0()); setMark(t, "alc", 1); setMark(t, "heat", 1); return 1; })()`);   // last night marked: Alcohol and Hot room
(async () => {
  // ---- adult on the phone: every shortcut there, in Kyle's order, and each opens its task
  let h = await open(who(30)); await h.page.waitForTimeout(800);
  check("adult: Today is Log weight, Log protein, Start session", (await names(h, "today")).join() === "Log weight,Log protein,Start session", await names(h, "today")); await h.ev("(holdClose(), 1)");
  check("adult: Progress is Measure, Baseline vs now, Pick a focus", (await names(h, "progress")).join() === "Measure,Baseline vs now,Pick a focus", await names(h, "progress")); await h.ev("(holdClose(), 1)");
  check("adult: Plan is Add an exercise, Change today, Edit plan", (await names(h, "plan")).join() === "Add an exercise,Change today,Edit plan", await names(h, "plan")); await h.ev("(holdClose(), 1)");
  const fit = await h.ev(`(holdOpen(document.querySelector("#tabs a[data-r=today]")), [...document.querySelectorAll(".holdm a b")].map(b => b.getBoundingClientRect()))`); await h.page.waitForTimeout(500);
  await h.page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => 0))));   // the circles fly in (0.4 s with delay); a busy CI runner can still be mid-flight at 500 ms
  const geo = await h.page.evaluate(() => { const b = [...document.querySelectorAll(".holdm a b")].map(x => x.getBoundingClientRect()), a = [...document.querySelectorAll(".holdm a")].map(x => x.getBoundingClientRect());
    return { in: a.every(r => r.left >= 0 && r.right <= innerWidth), row: Math.max(...b.map(r => r.top)) - Math.min(...b.map(r => r.top)), apart: b.every((r, i) => !i || r.left - b[i - 1].right >= 8), icon: document.querySelector(".holdm svg.hi-protein path")?.getAttribute("fill-rule") }; });
  check("adult: the three Today circles sit in one row inside the screen, apart", geo.in && geo.row < 1 && geo.apart, geo); await h.ev("(holdClose(), 1)");
  check("Log protein has Kyle's traced icon, filled with the even-odd rule", geo.icon === "evenodd", geo.icon);
  for (const r of ["today", "progress", "plan"]) await tapAll(h, "adult phone", r);
  await h.ev(`(settings.trMode = "str", settings.styles = [], saveSettings(), 1)`);   // Train left on Strength, which this plan has none of
  await names(h, "today"); await h.page.waitForTimeout(400); await h.page.locator(".holdm a", { hasText: "Start session" }).click(); await h.page.waitForTimeout(800);
  check("adult: Start session from a training type the plan has none of opens today's session on Muscle", await h.ev(`location.hash === "#train" && settings.trMode === "lift" && !document.querySelector(".trempty") && day === planFor(today0()).code`));
  let a = await alc(h);
  check("adult with a wearable: Food still has + Add alcohol today", a.link && a.wear, a);
  await mark(h); a = await alc(h);
  check("adult: a marked night still shows the Alcohol chip", a.chip, a);
  check("adult: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- 16 years old with a wearable: the calm Today set, no Measure, and no alcohol anywhere
  h = await open(who(16)); await h.page.waitForTimeout(800);
  const td = await names(h, "today"); await h.ev("(holdClose(), 1)");
  check("under 18: Today is exactly Start session, Check-out, Water", td.join() === "Start session,Check-out,Water", td);
  check("under 18: Today has no Log weight or Log protein", !td.some(t => /weight|protein/i.test(t)), td);
  const pg = await names(h, "progress"); await h.ev("(holdClose(), 1)");
  check("under 18: Progress has no Measure", !pg.includes("Measure") && pg.join() === "Baseline vs now,Pick a focus", pg);
  const pl = await names(h, "plan"); await h.ev("(holdClose(), 1)");
  check("under 18: Plan is the same as for an adult", pl.join() === "Add an exercise,Change today,Edit plan", pl);
  for (const r of ["today"]) await tapAll(h, "under 18 phone", r);
  a = await alc(h);
  check("under 18 with a wearable: no + Add alcohol today and no Alcohol chip", a.wear && !a.link && !a.chip && !a.words, a);
  await mark(h); a = await alc(h);
  check("under 18: a stored alcohol mark still shows no Alcohol chip or alcohol words", !a.chip && !a.link && !a.words, a);
  check("under 18: the stored mark is kept, not deleted", !!(await h.ev(`markOf(dailyIndexFor(today0())).alc`)));
  check("under 18: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- Hide weight and calories on, as an adult: the calm sets too
  h = await open(Object.assign(who(30), { settings: Object.assign({}, who(30).settings, { calm: true }) })); await h.page.waitForTimeout(800);
  check("adult with Hide weight and calories: the calm Today set", (await names(h, "today")).join() === "Start session,Check-out,Water"); await h.ev("(holdClose(), 1)");
  check("adult with Hide weight and calories: no Measure", !(await names(h, "progress")).includes("Measure")); await h.browser.close();

  // ---- rest day (Sun 10 Jan): Start session goes to Train and says so; Add an exercise and Change today are left out
  h = await open(Object.assign(who(30), { now: "2027-01-10T09:00:00" })); await h.page.waitForTimeout(800);
  const rp = await names(h, "plan"); await h.ev("(holdClose(), 1)");
  check("rest day: Plan has only Edit plan", rp.join() === "Edit plan", rp);
  await names(h, "today"); await h.page.waitForTimeout(400); await h.page.locator(".holdm a", { hasText: "Start session" }).click(); await h.page.waitForTimeout(800);
  check("rest day: Start session opens Train and says no session is planned today", await h.ev(`location.hash === "#train" && /No session planned today/.test(document.getElementById("banner").innerText)`));
  check("rest day: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- PC: no tab bar, so no hold menu; the same tasks open from holdGo, and alcohol follows age
  for (const age of [30, 16]) { const tag = age < 18 ? "PC, under 18" : "PC, adult";
    h = await open(who(age, [1440, 900])); await h.page.waitForTimeout(800);
    check(`${tag}: PC layout, tab bar hidden`, await h.ev(`document.documentElement.classList.contains("dsk") && getComputedStyle(document.getElementById("tabs")).display === "none"`));
    for (const k of await h.ev(`["today", "progress", "plan"].flatMap(holdKeys)`)) {
      await h.page.evaluate(() => { location.hash = "#me"; }); await h.page.waitForTimeout(300);
      const t = await h.ev(`HOLD_T["${k}"][0]`); await h.ev(`(holdGo("${k}"), 1)`);
      let ok = false; for (let n = 0; n < 20 && !ok; n++) { await h.page.waitForTimeout(250); ok = !!(await h.ev(OPENED[t])); }   // up to 5 s: on a busy runner the Progress page draws late, so the sheet opens after 1 s
      check(`${tag}: ${t} opens its task`, ok, await h.page.evaluate(() => ({ hash: location.hash, focus: document.activeElement?.outerHTML.slice(0, 80) }))); await shut(h); }
    a = await alc(h);
    check(age < 18 ? `${tag}: no alcohol link or chip` : `${tag}: + Add alcohol today is there`, age < 18 ? !a.link && !a.chip && !a.words : a.link, a);
    check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
})();
