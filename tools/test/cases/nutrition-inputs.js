// Nutrition hunt 22 Dec, batch 1: numbers a person types for food, body weight and height reach the sheet as they meant
// them (playbook codes T1, T2, T60, U1, U2, C4). Each case is followed to the screen, the phone copy (gl.cache /
// gl.settings), the write to the sheet, what the targets do with it, a reload, and a second phone that reads it back.
// Before the fix: "2,000" kcal was saved as 2, "-500" kcal and 2147483648 kcal were saved, "176 lb" in a kg box was
// 176 kg, an 800 kg weigh-in moved the targets, a height of "1.80" or "5'11" gave 0 g protein or 5,900 kcal, "18000"
// cm wrote 160,600 kcal to the sheet, and 300 taps of + wrote 14,970 kcal. Setup could not take 30 kg or 300 kg.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const f3 = PROFILES.find(p => p.name === "friend-3wk").opt;
const who = (s, o) => Object.assign({}, f3, o || {}, { settings: Object.assign({}, f3.settings, { nutri: "auto", weight: "80", height: "180", age: 30, dob: "1996-06-01", gender: "male", activity: "some", goals: ["muscle"], calm: false, units: { h: "cm", w: "kg" } }, s || {}) });
const cells = (h, rx) => h.writes.flatMap(w => JSON.parse(w).data || []).filter(d => rx.test(d.range)).map(d => d.values[0][0]);
const typeIn = (h, sel, v) => h.page.evaluate(([sel, v]) => { document.querySelectorAll("details").forEach(d => d.open = true);
  const e = document.querySelector(sel); if (!e) return null; e.value = v; e.dispatchEvent(new Event("change", { bubbles: true }));
  const f = e.closest(".f"); return { bad: f.classList.contains("bad"), fx: (f.querySelector(".fx") || f.querySelector(".err") || {}).textContent || "" }; }, [sel, v]);
const day = (h, c) => h.ev(`String(dval(dailyIndexFor(today0()), "${c}"))`);
const cacheDay = (h, c) => h.ev(`String((JSON.parse(localStorage.getItem("gl.cache")).daily[dailyIndexFor(today0())] || [])[colIdx("${c}")] ?? "")`);
(async () => {
  // Today › Food: calories typed the way people type them
  let h = await open(who()); await h.page.waitForTimeout(700);
  for (const [t, want] of [["2,000", "2000"], ["2.000", "2000"], ["1 800", "1800"], ["about 2000 kcal", "2000"], ["2OOO", "2000"], ["2,000 kcals", "2000"], ["maybe around 2,000", "2000"], ["2,000 or so", "2000"]]) {
    await h.ev(`(() => { D.daily[dailyIndexFor(today0())][colIdx("K")] = ""; render(); return 1; })()`); h.writes.length = 0;
    const r = await typeIn(h, '#view input[data-col="K"]', t); await h.page.waitForTimeout(900);
    check(`T60/U2/C4 Calories "${t}": saved as ${want} on the phone, in the phone copy and in the sheet`, (await day(h, "K")) === want && (await cacheDay(h, "K")) === want && cells(h, /^Daily!K\d+$/).map(String).includes(want) && !r.bad, { day: await day(h, "K"), sheet: cells(h, /^Daily!K/), r });
  }
  for (const t of ["-500", "2147483648", "Infinity", "NaN", "Free", "80-85"]) {
    h.writes.length = 0; const r = await typeIn(h, '#view input[data-col="K"]', t); await h.page.waitForTimeout(900);
    check(`T1/T2/U1 Calories "${t}": refused with a message, nothing written`, r.bad && /Use 0|Numbers only/.test(r.fx) && (await day(h, "K")) === "2000" && !cells(h, /^Daily!K/).length, { r, day: await day(h, "K"), sheet: cells(h, /^Daily!K/) });
  }
  for (const [c, t, want] of [["L", "150g", "150"], ["L", "-20", null], ["M", "2,500", "2500"], ["N", "1,000,000", null], ["P", "2,5 L", "2.5"], ["P", ".5", "0.5"], ["P", ".75 l", "0.75"], ["P", "0,5", "0.5"], ["P", "7,,5", null]]) {
    h.writes.length = 0; const r = await typeIn(h, `#view input[data-col="${c}"]`, t); await h.page.waitForTimeout(900);
    if (want) check(`U2 ${c} "${t}" saved as ${want}`, (await day(h, c)) === want && cells(h, new RegExp(`^Daily!${c}\\d+$`)).map(String).includes(want), { day: await day(h, c), r });
    else check(`T1/T2 ${c} "${t}" refused`, r.bad && !cells(h, new RegExp(`^Daily!${c}\\d+$`)).length, r);
  }
  for (const [c, t, want] of [["P", "500 ml", "0.5"], ["P", "1,500", "1.5"], ["Q", "0.2 g", "200"], ["M", "0.3 kg", "300"]]) {
    const r = await typeIn(h, `#view input[data-col="${c}"]`, t); await h.page.waitForTimeout(700);
    check(`review: ${c} "${t}" saved as ${want} (unit or decimal comma read)`, (await day(h, c)) === want, { day: await day(h, c), r });
  }
  // later: Progress › Body "Food against target" reads the 2000, not 2
  await h.page.evaluate(() => location.hash = "#progress/body"); await h.page.waitForTimeout(600);
  check("downstream: the food chart counts the 2,000 kcal day", await h.ev(`num(dval(dailyIndexFor(today0()), "K")) === 2000`));
  // reload: the value is still there
  await h.page.reload(); await h.page.waitForTimeout(900);
  check("reload: Calories still 2000", (await day(h, "K")) === "2000", await day(h, "K"));
  check("no page errors (food)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // second phone: reads the value the sheet holds
  h = await open(Object.assign(who(), { mut: D => { const i = 20; (D.daily[i] = D.daily[i] || [])[10] = "2000"; } })); await h.page.waitForTimeout(600);
  check("second phone: the sheet value 2000 reads back as 2000", await h.ev(`num(D.daily[20][10]) === 2000`)); await h.browser.close();

  // Today › Weight: unit typed after the number, and a typo out of range
  h = await open(who()); await h.page.waitForTimeout(700);
  h.writes.length = 0; let r = await typeIn(h, '#view input[data-col="I"]', "176 lb"); await h.page.waitForTimeout(900);
  check('U2 Weight "176 lb" in a kg box is saved as 79.83 kg', (await day(h, "I")) === "79.83" && cells(h, /^Daily!I\d+$/).map(String).includes("79.83"), { day: await day(h, "I"), r });
  for (const t of ["800", "0.08", "-80", "8"]) {
    h.writes.length = 0; r = await typeIn(h, '#view input[data-col="I"]', t); await h.page.waitForTimeout(900);
    check(`T1 Weight "${t}" kg refused, nothing written`, r.bad && !cells(h, /^Daily!I\d+$/).length && (await day(h, "I")) === "79.83", { r, day: await day(h, "I") });
  }
  { h.writes.length = 0; const r2 = await typeIn(h, '#view input[data-col="I"]', "82.5,"); await h.page.waitForTimeout(900);
    check('C4 Weight "82.5," (comma typed after) is saved as 82.5 kg, not 825', (await day(h, "I")) === "82.5" && cells(h, /^Daily!I\d+$/).map(String).includes("82.5"), { day: await day(h, "I"), r2 });
    await typeIn(h, '#view input[data-col="I"]', "79.83"); await h.page.waitForTimeout(600);
  }
  await h.ev(`(() => { D.daily[dailyIndexFor(today0()) - 1][colIdx("I")] = "800"; return 1; })()`);
  check("downstream: an 800 kg weigh-in already in the sheet does not move the 7-day weight or the targets", (await h.ev("bwNow()")) < 100 && (await h.ev("nutriPlan().kcal")) < 5000, [await h.ev("bwNow()"), await h.ev("nutriPlan().kcal")]);
  await h.browser.close();
  h = await open(who({ units: { h: "cm", w: "lb" } })); await h.page.waitForTimeout(700);
  h.writes.length = 0; r = await typeIn(h, '#view input[data-col="I"][data-wu]', "1,000"); await h.page.waitForTimeout(900);
  check('C4 Weight "1,000" lb is read as 1000 lb and refused (was saved as 0.45 kg)', r.bad && !cells(h, /^Daily!I\d+$/).length, { r, sheet: cells(h, /^Daily!I/) });
  h.writes.length = 0; r = await typeIn(h, '#view input[data-col="I"][data-wu]', "80 kg"); await h.page.waitForTimeout(900);
  check('U2 Weight "80 kg" in a lb box is saved as 80 kg', (await day(h, "I")) === "80", await day(h, "I")); await h.browser.close();

  // Me › Height: metres, feet and inches, sentences and typos
  h = await open(who({}, { hash: "#me/profile" })); await h.page.waitForTimeout(700);
  for (const [t, want] of [["1.80", "180"], ["1,80", "180"], ["5'11", "180"], ["5 ft 11", "180"], ["180cm", "180"], ["I'm about 180", "180"], ["250", "250"], ["100", "100"]]) {
    await h.ev(`settings.height = "170"; 1`); await typeIn(h, "#pH", t); await h.page.waitForTimeout(250);
    check(`U1/U2 Height "${t}" saved as ${want} cm`, (await h.ev("settings.height")) === want && JSON.parse(await h.page.evaluate(() => localStorage.getItem("gl.settings"))).height === want, await h.ev("settings.height"));
  }
  await h.ev(`settings.height = "170"; 1`); await typeIn(h, "#pH", "1m80"); await h.page.waitForTimeout(250);
  check('review: Height "1m80" saved as 180 cm (was 180 before the fix, keep it)', (await h.ev("settings.height")) === "180", await h.ev("settings.height"));
  for (const t of ["18000", "-180", "0", "1e3", "Infinity", "5'11 or 6'"]) {
    await h.ev(`settings.height = "180"; 1`); h.writes.length = 0; await typeIn(h, "#pH", t); await h.page.waitForTimeout(900);
    const big = cells(h, /^Targets!B\d+$/).some(v => +v > 10000);
    check(`T1/T2 Height "${t}" refused: height stays 180, no huge target written`, (await h.ev("settings.height")) === "180" && !big, { h: await h.ev("settings.height"), w: cells(h, /^Targets/) });
  }
  check("Height refused shows how to type it", /Use 100-250 cm/.test(await h.page.evaluate(() => document.querySelector("#pH").closest(".f").innerText)));
  await h.browser.close();
  h = await open(who({ units: { h: "ftin", w: "lb" } }, { hash: "#me/profile" })); await h.page.waitForTimeout(700);
  check("ft/in user: Me shows height in feet and inches", (await h.page.evaluate(() => document.querySelector("#pH").value)) === `5' 11"` && /ft and in/.test(await h.page.evaluate(() => document.querySelector("#pH").closest(".f").innerText)));
  await typeIn(h, "#pH", "6 1"); await h.page.waitForTimeout(300);
  check('ft/in user: "6 1" is 6 ft 1 in = 185 cm', (await h.ev("settings.height")) === "185", await h.ev("settings.height"));
  await typeIn(h, "#pH", ""); await h.page.waitForTimeout(300);
  check("Me: an empty Height box clears the height (it used to put the old one back)", (await h.ev("settings.height")) === "" && JSON.parse(await h.page.evaluate(() => localStorage.getItem("gl.settings"))).height === "" && (await h.page.evaluate(() => document.querySelector("#pH").value)) === "", await h.ev("settings.height")); await h.browser.close();

  // dirty data from before the fix: a height kept as "511" or "1.8"
  h = await open(who({ height: "511" })); await h.page.waitForTimeout(700);
  check('T49 a height kept as "511" gives no target (was 5,900 kcal)', (await h.ev("nutriPlan()")) === null && !cells(h, /^Targets!B\d+$/).some(v => +v > 5000), cells(h, /^Targets/)); await h.browser.close();
  h = await open(who({ height: "1.8" })); await h.page.waitForTimeout(700);
  check('T49 a height kept as "1.8" is read as 180 cm', (await h.ev("nutriPlan().prot")) > 100, await h.ev("nutriPlan().prot"));
  await h.page.evaluate(() => location.hash = "#me/profile"); await h.page.waitForTimeout(400);
  check('review: Me shows a height kept as "1.8" as 180, not 2', (await h.page.evaluate(() => document.querySelector("#pH").value)) === "180");
  check('review: setup starts from 180 cm for a height kept as "1.8"', Math.round(await h.ob("(obApi.showOnboarding(), ob.hcm)")) === 180, await h.ev("ob.hcm")); await h.browser.close();
  h = await open(who({ nutri: "", calm: false }, { hash: "#me/targets", mut: D => { const r = D.targets.find(v => String(v[0]).startsWith("Calorie target, now")); if (r) r[1] = "1100"; } })); await h.page.waitForTimeout(700);
  await h.page.evaluate(() => document.querySelector('[data-act="cal-"]')?.click()); await h.page.waitForTimeout(900);
  check("review: own target 1,100 kcal (under the lowest): − leaves it, it does not jump up", (await h.ev(`tgt("Calorie target, now")`)) === "1100", await h.ev(`tgt("Calorie target, now")`)); await h.browser.close();

  // Me › Targets: the − and + buttons under rage taps
  for (const age of [30, 15]) {
    h = await open(who({ age, dob: `${2026 - age}-06-01`, ageOk: age < 18 ? { band: "teen", guardian: true } : { band: "adult" }, goals: ["fatloss"], gender: "female", weight: "60", height: "165", activity: "desk" }, { hash: "#me/targets" })); await h.page.waitForTimeout(700);
    const tap = (a, n) => h.page.evaluate(([a, n]) => { for (let i = 0; i < n; i++) document.querySelector(`[data-act="${a}"]`)?.click(); }, [a, n]);
    const kc = () => h.ev("nutriPlan().kcal");
    await tap("cal-", 40); const low = await kc();
    await tap("cal+", 1); const up1 = await kc();
    check(`T21 age ${age}: after 40 taps of −, one + raises the target (was dead)`, up1 > low, [low, up1]);
    await tap("cal+", 300); await h.page.waitForTimeout(900);
    const n = await h.ev("(n => [n.kcal, n.base])(nutriPlan())");
    check(`T2/T21 age ${age}: 300 taps of + stop 1,000 kcal over (was ${age < 18 ? "15,440" : "14,970"} kcal)`, n[0] <= Math.round((n[1] + 1000) / 10) * 10 && !cells(h, /^Targets!B\d+$/).some(v => +v > 6000), n);
    check(`age ${age}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  h = await open(who({ nutri: "" }, { hash: "#me/targets" })); await h.page.waitForTimeout(700);
  await h.page.evaluate(() => { for (let i = 0; i < 80; i++) document.querySelector('[data-act="cal-"]')?.click(); }); await h.page.waitForTimeout(1200);
  check("T1 own calories: 80 taps of − stop at the lowest target, never 0 or less", +(await h.ev(`tgt("Calorie target, now")`)) >= 1500, await h.ev(`tgt("Calorie target, now")`)); await h.browser.close();

  // setup takes the extreme bodies the app is tested with
  h = await open({ ls: { "gl.onboarded": false } }); await h.page.waitForTimeout(800);
  const rg = await h.ev(`[obRange(H_CM[0], H_CM[1], 1), obRange(BW_KG[0], BW_KG[1], 0.5)].map(a => [a[0], a[a.length - 1]])`);
  check("setup wheels reach 100-250 cm and 25-350 kg (were 120-230 cm and 35-250 kg)", JSON.stringify(rg) === "[[100,250],[25,350]]", rg);
  check("a 30 kg, 100 cm body and a 300 kg, 250 cm body get targets", await h.ev(`(() => { Object.assign(settings, { height: "100", age: 30, gender: "female", activity: "desk", goals: ["fitness"] }); const a = nutriPlan(30); settings.height = "250"; const b = nutriPlan(300); return !!a && !!b && a.kcal > 0 && b.kcal > 0; })()`));
  await h.browser.close();
})();
