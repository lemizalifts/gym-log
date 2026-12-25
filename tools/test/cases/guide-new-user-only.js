/* Kyle 24 Dec: the page guides open by themselves only for a brand new person who just finished setup. A person who already uses the app,
   a second phone and "I have used it before" get none; the ? button works for everyone. */
const { open, check, settle } = require("../lib.js"), F = require("../fakesheet.js");
const seed = () => JSON.parse(JSON.stringify(require("../seed.json")));
const up = h => h.page.evaluate(() => !!document.querySelector("#guide"));
const PAGES = ["#today", "#train", "#plan/week", "#plan/program", "#plan/machines", "#plan/cardio", "#plan/build", "#progress/overview", "#progress/strength", "#progress/pl", "#progress/body", "#progress/review", "#me"];
const tour = async (h, pages = PAGES) => {   // the pages where a guide opened by itself (it needs about 1 s)
  const out = []; for (const p of pages) { await h.page.evaluate(x => { location.hash = x; }, p); await settle(h.page); await h.page.waitForTimeout(1400); if (await up(h)) { out.push(p); await h.page.keyboard.press("Escape"); } } return out; };
const none = async (h, who) => { const t = await tour(h); check(`${who}: no guide opens by itself on any page`, !t.length, t);
  await h.page.click("#top .gdbtn"); check(`${who}: the ? button opens the guide`, await h.page.waitForSelector("#guide", { timeout: 8000 }).then(() => true, () => false)); await h.page.keyboard.press("Escape"); };
const ANS = { name: "Sam", gender: "male", std: "m", age: 30, act: "desk", goals: ["muscle"], styles: ["pump"], exp: "start", wdays: [0, 2, 4], days: 3, mins: 60, split: "fb3", focus: "bigger", wear: "None", kit: "full", hurt: "no" };
const empty = D => { D.log.forEach(v => { for (let k = 7; k < v.length; k++) if (k < 25 || k > 28) v[k] = ""; }); };
const fresh = (mut, o) => open({ now: "2026-12-26T09:00:00", hash: "#today", token: true, sheet: true, mut, settings: { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, issues: [], issueType: {}, wdays: [], split: "", styles: [], name: "" }, ls: { "gl.onboarded": undefined, "gl.guides": {}, "gl.migCred2": { "friend-sheet": 1 } }, ...o });
const finish = async (h, wait) => { await h.ev("showOnboarding()"); await h.page.waitForTimeout(700); await h.ev(`Object.assign(ob, ${JSON.stringify(ANS)}); ob.start = isoDay(obStarts()[0]); ob.step = OB.indexOf("done"); obShow(true); obFoot(); 1`); await h.page.waitForTimeout(600); await h.page.click("#obGo"); await h.page.waitForTimeout(4200); if (wait) await h.page.waitForSelector("#guide p", { timeout: 15000 }).catch(() => {});   // a busy machine needs longer
  h.first = await h.page.$eval("#guide p", p => p.textContent).catch(() => ""); if (h.first) for (let n = 0; n < 9 && await up(h); n++) { h.last = await h.page.$eval("#guide p", p => p.textContent); h.n = n + 1; await h.page.click("#guide [data-g=next]"); await h.page.waitForTimeout(60); } };
const found = { id: "SHEETA", name: "Gym Nut training log", modifiedTime: "2026-12-22T18:00:00Z", lifts: 1 };
const fill = (v, plain, load) => { while (v.length < 47) v.push(""); v[2] = v[26] = plain; v[7] = load; v[8] = "3"; v[9] = "2"; v[29] = load; };
const sbd = D => { [["D1", "Squat", 142.5], ["D2", "Competition bench press", 90], ["D3", "Deadlift", 175]].forEach(([d, n, w0]) => { for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) fill(r, n, String(w0 + 2.5 * w)); } }); };
const runs = [
  async () => { const h = await fresh(empty); await h.ev(`(showSheetFound([${JSON.stringify(found)}]), 1)`); await finish(h); const t = await tour(h, ["#today", "#train", "#me"]);
    check("their old sheet was found, but they start a new one: no guide opens by itself", !!(await h.ev('ls.get("gl.onboarded")')) && !h.first && !t.length, [h.first, t]); await h.browser.close(); },
  async () => { for (const [who, s, o] of [["Hide weight and calories on", { calm: true }], ["Hide weight and calories on, with SBD sets", { calm: true, std: "m" }, { now: "2027-01-13T09:00:00", mut: sbd }], ["age 15", { dob: "2011-06-01", ageOk: { band: "teen", guardian: true, at: "2026-12-01" } }]]) { const h = await open({ now: "2026-12-16T09:00:00", hash: "#today", settings: s, ...o }), bad = []; let n = 0;
      check(`${who}: the setting is on`, await h.ev("calmMode()"));
      for (const p of PAGES) { await h.page.evaluate(x => { location.hash = x; }, p); await settle(h.page); await h.page.click("#top .gdbtn"); await h.page.waitForSelector("#guide", { timeout: 8000 });
        for (; await up(h);) { const t = await h.page.$eval("#guide p", x => x.textContent); n++; if (/calorie|body ?weight|your weight|weight, size|photo/i.test(t)) bad.push([p, t]); await h.page.click("#guide [data-g=next]"); await h.page.waitForTimeout(60); } }
      check(`${who}: no guide talks about calories, body weight or photos`, n > 40 && !bad.length, [n, bad]); await h.browser.close(); } },
  async () => { const h = await open({ now: "2026-12-16T09:00:00", hash: "#today", ls: { "gl.guides": {} } }); await none(h, "a person who already uses the app, on this phone");
    await h.ev('(ls.set("gl.guides", { train: 1 }), settings.trMode = "cardio", 1)'); const t = await tour(h, ["#today", "#train"]); check("the same person on Train > Cardio: no guide by itself", !t.length, t);
    await h.ev('(settings.trMode = "lift", 1)'); await finish(h); const s = await tour(h, ["#today", "#train", "#me"]); check("setup played again from Me: no guide by itself", !s.length && !(await h.ev('ls.get("gl.guideNew")')), s);
    check("no errors (this phone)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); },
  async () => { const S = F.make(seed()), h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true, google: S.handler, ls: { "gl.guides": {} }, settings: { guides: {} } }); await none(h, "a second phone with the same sheet"); await h.browser.close(); },
  async () => { const h = await fresh(empty); await h.ev("showOnboarding()"); await h.page.waitForTimeout(700); const label = await h.page.$eval("#obSkip", b => b.textContent); await h.page.click("#obSkip"); await h.page.waitForTimeout(2500);
    check('the skip button says "I have used it before"', /I have used it before/.test(label), label); check("it ends the setup", !!(await h.ev('ls.get("gl.onboarded")'))); const t = await tour(h); check('"I have used it before": no guide opens by itself on any page', !t.length, t); await h.browser.close(); },
  async () => { const h = await fresh(D => { empty(D); D.log[0][8] = "8"; }); check("this sheet has logged sets", await h.ev('D.log.some(r => (r[8] || "") !== "")')); await finish(h); const t = await tour(h, ["#today", "#train", "#me"]); check("setup finished on a sheet with logged sets: no guide opens by itself", !!(await h.ev('ls.get("gl.onboarded")')) && !t.length, t); await h.browser.close(); },
  async () => { const h = await fresh(empty); await finish(h, true);
    check("a new person after setup: the page with their finished plan has its own guide, to Use this plan", h.n === 4 && /made from your setup answers/.test(h.first) && /Use this plan/.test(h.last), [h.n, h.first, h.last]);
    const some = ["#today", "#me", "#progress/overview"], t = await tour(h, some); const seen = await h.ev('Object.keys(guideSeen())');
    check("a new person after setup: each page they open has its guide", some.every(p => t.includes(p) || seen.includes(p.slice(1))) && t.length >= 2, { t, seen });
    const b = await tour(h, some); check("the new person: each guide opens once", !b.length, b);
    await h.page.reload(); await h.page.waitForTimeout(1500); const c = await tour(h, ["#progress/body", "#today"]); check("after the app is opened again a page they never opened still has its guide, the others not", c.join() === "#progress/body", c);
    check("no errors (new person)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }];
(async () => { await Promise.all(runs.map(r => r())); })();
