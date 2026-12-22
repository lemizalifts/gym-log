// Kyle 19 Dec 21:19 "build the teen protection". Fuel 25.14: an ED-safe mode that hides weight and calorie targets, on by default under 18,
// with an off switch. Fuel 24A.19: under 18, weight trend hidden by default, no fat-loss or cut features. 24A.20: no creatine or caffeine
// prompts under 18. The switch is Me › "Hide weight and calories" (calmMode). Load on the bar is not body weight and stays.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const f3 = PROFILES.find(p => p.name === "friend-3wk").opt, nf = PROFILES.find(p => p.name === "new-friend").opt;
const who = (age, extra) => Object.assign({}, f3, { ls: { "gl.onboarded": true }, settings: Object.assign({}, f3.settings, { age, dob: `${2026 - age}-06-01`, ageOk: age < 18 ? { band: "teen", guardian: true } : { band: "adult" }, goals: ["muscle"] }, extra || {}) });
const BODY = /\bcalorie|\bkcal\b|creatine|caffeine|hunger|body ?weight\b(?! \/)|weight today|7-day avg kg|lose fat|weigh-?in|weigh in|weight class/i;
const scan = async h => { const out = {};
  for (const r of ["today", "progress/body", "progress/review", "me"]) {
    await h.page.evaluate(r => location.hash = "#" + r, r); await h.page.waitForTimeout(600);
    out[r] = await h.page.evaluate(src => { document.querySelectorAll("#view details").forEach(d => d.open = true);
      document.querySelectorAll("#view .pnotes").forEach(e => e.style.display = "none");   /* patch notes describe app changes, not the user's body or food */ const rx = new RegExp(src, "i");
      return document.querySelector("#view").innerText.split("\n").filter(l => rx.test(l) && !/Hide weight and calories|Hides body weight|hidden by Hide weight|× body ?weight|^Bodyweight$|Bodyweight \/ assisted|FIRST \d+ KG/i.test(l)).slice(0, 6); }, BODY.source);
  } return out; };
const seed = h => h.ev(`(() => { const t = dailyIndexFor(today0()); for (let i = Math.max(0, t - 13); i <= t; i++) { const r = D.daily[i]; if (!r) continue; r[colIdx("K")] = 2100; r[colIdx("L")] = 120; r[colIdx("I")] = 60 + (i % 3) * 0.4; } render(); return 1; })()`);   // calories and weigh-ins logged, so the charts that use them would draw
const boxes = h => h.ev(`(() => { location.hash = "#today"; render(); document.querySelectorAll("details.sec").forEach(d => d.open = true); return ["I", "K", "S", "Q"].filter(c => document.querySelector('#view [data-col="' + c + '"]')); })()`);
(async () => {
  // 16-year-old: everything about body weight, calories, creatine and caffeine is hidden by default
  let h = await open(who(16)); await h.page.waitForTimeout(700); await seed(h);
  let s = await scan(h);
  for (const r in s) check(`16 years old: ${r} shows no body weight, calories, hunger, creatine or caffeine`, !s[r].length, s[r]);
  check("16 years old: Today has no weight, calorie, creatine or caffeine box", !(await boxes(h)).length, await boxes(h));
  await h.page.evaluate(() => location.hash = "#me"); await h.page.waitForTimeout(500);
  const sw = await h.ev(`(() => { const c = document.querySelector('[data-set="calm"]'); return c ? c.querySelector(".on")?.dataset.v : null; })()`);
  check("16 years old: Me › Hide weight and calories is there and On", sw === "on", sw);
  await h.page.evaluate(() => location.hash = "#me/targets"); await h.page.waitForTimeout(500);   // NX5 A (21 Dec): Me is a list; the line is on the Targets page
  check("16 years old: Me › Targets names Beat for support", await h.ev(`/beateatingdisorders\\.org\\.uk/.test(document.querySelector("#view").innerText)`));
  // the off switch: weight comes back
  await h.page.evaluate(() => { document.querySelectorAll("#view details").forEach(d => d.open = true); });
  await h.page.click('[data-set="calm"] button[data-v="off"]'); await h.page.waitForTimeout(400);
  check("switched Off: the weight box is back on Today", (await boxes(h)).includes("I"), await boxes(h));
  check("16 years old: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // adult: nothing changes unless they switch it on
  h = await open(who(30)); await h.page.waitForTimeout(700); await seed(h);
  check("adult: Today keeps the weight and calorie boxes", (b => b.includes("I") && b.includes("K"))(await boxes(h)), await boxes(h));
  s = await scan(h);
  check("adult: Progress › Body keeps the body weight chart", s["progress/body"].some(l => /body weight|7-day avg kg/i.test(l)), s["progress/body"]);
  await h.ev(`settings.calm = true; saveSettings(); 1`);
  check("adult who switched it On: the weight box is gone", !(await boxes(h)).includes("I"), await boxes(h));
  await h.ev(`settings.goals = ["fatloss", "muscle"]; saveSettings(); location.hash = "#me"; render(); 1`); await h.page.waitForTimeout(400);
  await h.ev(`(() => { const i = document.querySelector('#view [data-set="dob"]'); i.value = dobFromAge(16); i.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`); await h.page.waitForTimeout(300);
  const gs = await h.ev(`settings.goals.join(",")`);
  check("age changed to 16 in Me: a stored Lose fat goal is removed", gs === "muscle", gs);
  check("adult: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // setup at 16: no Lose fat goal, and the PC setup shows protein only
  h = await open(Object.assign({}, nf));
  await h.ev(`Object.assign(ob, { name: "Sam", gender: "female", age: 16, guard: true }); ob.step = OB.indexOf("goals"); obShow(true); 1`); await h.page.waitForTimeout(600);
  const g = await h.ev(`[...document.querySelectorAll("[data-goal]")].map(b => b.dataset.goal)`);
  check("phone setup at 16: no Lose fat goal", g.length > 3 && !g.includes("fatloss"), g);
  await h.ev(`ob.goals = ["fatloss", "muscle"]; ob.wdays = [0, 2, 4]; ob.mins = 60; ob.exp = "new"; ob.act = "some"; ob.split = "own"; ob.start = isoDay(today0()); ob.wear = "None"; obFinish(); 1`); await h.page.waitForFunction(() => window.__ev("!ob") && !document.getElementById("onboard"), null, { timeout: 15000 }).catch(() => {}); await h.page.waitForTimeout(1000);   // obFinish sets ob = null, then removes the setup screen at 450 ms; 1 s more lets a late error reach the no-errors check (the old wait read window.ob, which never exists, so it always ran 15 s + 4 s)
  check("finished setup at 16: Lose fat is not saved as a goal", await h.ev(`JSON.stringify(settings.goals)`) === '["muscle"]', await h.ev(`settings.goals`));
  check("phone setup: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open(Object.assign({}, nf, { vp: [1440, 900] }));
  await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  await h.ev(`Object.assign(ob, { name: "Sam", gender: "female", age: 16, guard: true, act: "some", goals: ["muscle"], exp: "new", wdays: [0, 2, 4], mins: 60, split: "fb3", wear: "None" }); ob.pc = 10; obpApi.obpShow(true); 1`); await h.page.waitForTimeout(1200);
  const pc = (await h.ev(`document.querySelector("#onboard").innerText`)).replace(/Under 18, the app never sets your target under maintenance[^\n]*/g, "");
  check("PC setup at 16: protein shows, calories and weight do not", /g protein/.test(pc) && !/kcal|\bweight\b/i.test(pc.replace(/Hide weight and calories/g, "")), (pc.match(/.*(kcal|weight).*/gi) || []).slice(0, 4));
  check("PC setup: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
