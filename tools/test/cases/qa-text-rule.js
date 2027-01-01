// QA text rule (1.203.0): what a new user reads follows Kyle's app text rule (plain complete sentences, no narrative framing,
// no punchy fragments, no hype), and a PC never says "tap". A new friend walks the setup on a phone and on a PC, then opens
// Today, Train and Progress; the old lines must not show. The source check covers lines the walk cannot reach.
const fs = require("fs"), path = require("path");
const { open, check } = require("../lib.js"), { PROFILES, ROUTES } = require("../friends.js");
const OLD = ["Normal day: train as planned", "Nothing here but us chickens", "Not just a log", "Other apps log", "This one coaches",
  "Everything logged. Eat well", "Session done. Now food", "25 minutes often turns into 60", "Most results for the least gym time",
  "Everything three times a week", "for people who love the gym", "same results if life gets busy", "the size people see", "Even growth",
  "not the dream week", "Two days a week you keep beats five you miss", "Work, walking, daily life", "Pick one; the app builds it",
  "look around and log a check-in if you like", "Sets your calorie target", "Sets your strength score", "opens in one tap", "— no signal",
  "Workout / plan logic", "Session and workout data", "That workout link is broken", "Share this workout", "Steal this workout",
  "Your best fit", "Answers in, a full block out", "The lifts feel natural", "Gains come slowly now", "fmtRir(co.t)} in the tank",
  "nothing saved on this phone", "Upper one day, lower the next"];
const found = t => OLD.filter(s => t.includes(s));
const friend = PROFILES.find(p => p.name === "new-friend");
// read the words as written: capitals from CSS (text-transform) are turned off first
const body = h => h.page.evaluate(() => { if (!document.getElementById("qaNoCaps")) { const st = document.createElement("style"); st.id = "qaNoCaps"; st.textContent = "*{text-transform:none!important}"; document.head.append(st); } return document.body.innerText; });
(async () => {
  const src = ["app.js", "setup.js", "plan.js", "cardio.js", "me.js", "progress.js", "obpc.js", "prog.js"].map(f => fs.readFileSync(path.join(__dirname, "..", "..", "..", f), "utf8")).join("\n");
  check("source: none of the old lines is left in app.js or obpc.js", !found(src).length, found(src));

  // phone: walk the phone setup page by page (start tomorrow, so Today shows the before-the-first-session card)
  const ph = await open(Object.assign({}, friend.opt)); let t = "";
  for (let i = 0; i < 40; i++) { const k = await ph.ev("typeof ob !== 'undefined' && ob ? OB[ob.step] : null"); if (!k) break;
    await ph.page.waitForTimeout(300); t += "\n" + await body(ph);
    await ph.ev(`ob && Object.assign(ob, { name: ob.name || "Sam", gender: ob.gender || "male", age: 24, goals: ob.goals.length ? ob.goals : ["muscle"], exp: ob.exp || "new", wdays: ob.wdays.length ? ob.wdays : [1, 3, 5], mins: ob.mins || 60, act: ob.act || "light", hu: "cm", wu: "kg", start: OB[ob.step] === "start" ? isoDay(obStarts()[1] || obStarts()[0]) : ob.start, split: ob.split || "fb3", wear: ob.wear || "None" }) && obFoot()`);
    await ph.page.evaluate(() => document.getElementById("obGo")?.click()); await ph.page.waitForTimeout(400); }
  await ph.page.waitForTimeout(800);
  for (const r of ["today", "train", "progress"]) { await ph.page.evaluate(x => { location.hash = "#" + x; }, r); await ph.page.waitForTimeout(300); t += "\n" + await body(ph); }
  check("phone: setup, Today, Train and Progress show none of the old lines", !found(t).length, found(t));
  check("phone: still says tap", /\btap\b/i.test(t));
  check("phone: no page errors", !ph.errs.length, ph.errs.slice(0, 3));
  await ph.browser.close();

  // PC (html.dsk): the 10-page PC setup, then every page, the feedback sheet, the practice bar and the sign-in bar
  const h = await open(Object.assign({}, friend.opt, { vp: [1440, 900] }));
  await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {}); const p = h.page; let pc = "";
  check("PC: html.dsk is on and the PC setup shows", await p.evaluate(() => document.documentElement.classList.contains("dsk") && !!document.querySelector("#onboard.obpc")));
  for (let i = 0; i < 14; i++) { if (!(await p.evaluate(() => !!document.getElementById("obpGo")))) break;
    await p.waitForTimeout(350); pc += "\n" + await body(h);
    await h.ev(`ob && Object.assign(ob, { name: ob.name || "Sam", gender: ob.gender || "male", age: 24, act: ob.act || "desk", goals: ob.goals.length ? ob.goals : ["muscle"], exp: ob.exp || "new", wdays: ob.wdays.length ? ob.wdays : [0, 2, 4], mins: ob.mins || 60, start: ob.start || (obStarts()[0] ? isoDay(obStarts()[0]) : ob.start) })`);
    await p.evaluate(() => { const b = document.querySelector("#onboard .op-page:not(.leaving) #obpGo"); b.disabled = false; b.click(); }); await p.waitForTimeout(500); }
  await p.waitForTimeout(3600);
  for (const r of ROUTES) { await p.evaluate(x => { location.hash = "#" + x; }, r); await p.waitForTimeout(250); pc += "\n" + await body(h); }
  await h.ev("openFeedback()"); await p.waitForTimeout(200); pc += "\n" + await body(h);
  await h.ev("PRACTICE = true; pracBar()"); pc += "\n" + await body(h); await h.ev("PRACTICE = false; pracBar()");
  await h.ev("signInBanner()"); pc += "\n" + await body(h);
  check("PC: setup, every page and the sheets show none of the old lines", !found(pc).length, found(pc));
  const taps = pc.match(/[^\n]{0,40}\btap\b[^\n]{0,40}/gi) || [];
  check('PC: no "tap" or "Tap" anywhere', !taps.length, taps.slice(0, 8));
  check("PC: no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
