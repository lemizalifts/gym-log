// The account page has one name, "Me" (PC sidebar, route #me). No text calls it "You"; w.html says what its button does;
// in-app hints name buttons with tapWord(), so a PC says "Click". Run on a new friend (phone and PC) and the owner's PC.
const fs = require("fs"), path = require("path");
const { open, check } = require("../lib.js"), { PROFILES, ROUTES, onboard } = require("../friends.js");
const friend = PROFILES.find(p => p.name === "new-friend"), REPO = path.resolve(__dirname, "..", "..", "..");
const YOU = /\bYou\s*(›|>|&gt;|&rsaquo;)|\b(in|open|Open|to) You\b(?!['’])|You and settings|The You page/;
const body = h => h.page.evaluate(() => document.body.innerText);
const head = h => h.page.evaluate(() => ((document.querySelector("#top h1, #view h1") || {}).textContent || "").trim());
(async () => {
  const notes = /^\s*\["1\.\d+\.\d+", "20\d\d-/;   // old Patch Notes are history and stay as written
  const src = ["app.js", "setup.js", "plan.js", "cardio.js", "me.js", "progress.js", "obpc.js", "prog.js"].flatMap(f => fs.readFileSync(path.join(REPO, f), "utf8").split("\n")).filter(l => !notes.test(l)), bad = src.filter(l => YOU.test(l));
  check("source: no line names the page 'You'", !bad.length, bad.map(l => l.match(YOU)[0]));
  const taps = src.join("\n").match(/Tap Later|tap Fix|tap Exit|Tap Lifter done|tap Edit in Program|tap Save to my sheet|tap "Load"/g) || [];
  check("source: in-app button hints use tapWord()", !taps.length, taps);

  // phone: setup text, then every main page; the Me page heading is "Me"
  let h = await open(Object.assign({}, friend.opt)); let t = "";
  for (let i = 0; i < 40; i++) { const k = await h.ev("typeof ob !== 'undefined' && ob ? OB[ob.step] : null"); if (!k) break;
    await h.page.waitForTimeout(250); t += "\n" + await body(h);
    await h.ev(`ob && Object.assign(ob, { name: ob.name || "Sam", gender: ob.gender || "male", age: 24, goals: ob.goals.length ? ob.goals : ["muscle"], exp: ob.exp || "new", wdays: ob.wdays.length ? ob.wdays : [1, 3, 5], mins: ob.mins || 60, act: ob.act || "light", hu: "cm", wu: "kg", start: ob.start || "2026-12-14", split: ob.split || "own", wear: ob.wear || "None" }) && obFoot()`);
    await h.page.evaluate(() => document.getElementById("obGo")?.click()); await h.page.waitForTimeout(400); }
  await h.page.waitForTimeout(600);
  for (const r of ROUTES) { await h.page.evaluate(x => { location.hash = "#" + x; }, r); await h.page.waitForTimeout(250); t += "\n" + await body(h); }
  await h.page.evaluate(() => { location.hash = "#today"; }); await h.page.waitForTimeout(300);
  check("phone: avatar button is labelled Me and settings", await h.page.evaluate(() => (document.querySelector(".avatar") || {}).ariaLabel) === "Me and settings", await h.page.evaluate(() => (document.querySelector(".avatar") || {}).ariaLabel));
  check("phone: the Me button shows the profile icon, not a letter", await h.page.evaluate(() => { const a = document.querySelector("#top .avatar"); return !!a.querySelector("svg.meic") && !a.textContent.trim(); }));
  await h.page.evaluate(() => { location.hash = "#me"; }); await h.page.waitForTimeout(300);
  check("phone: the Me page heading is 'Me'", await head(h) === "Me", await head(h));
  check("phone: setup and every page never call the page 'You'", !YOU.test(t), (t.match(YOU) || [])[0]);
  check("phone: no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // PC: the Me page, the builder hint and the Train tools sheet say Me and Click
  h = await open({ vp: [1440, 900], hash: "#me" }); await h.page.waitForTimeout(300); let pc = await body(h);
  check("PC: the Me page heading is 'Me'", await head(h) === "Me", await head(h));
  await h.page.evaluate(() => { location.hash = "#plan/build"; }); await h.page.waitForTimeout(400);
  await h.page.evaluate(() => document.querySelector("[data-act=pbbuild]") && document.querySelector("[data-act=pbbuild]").click()); await h.page.waitForTimeout(400);
  const bt = await body(h); pc += "\n" + bt;
  check("PC builder: issues hint points to Me › Profile", /any time in Me › Profile\./.test(bt), (bt.match(/[^\n]{0,30}any time in[^\n]{0,20}/) || [""])[0]);
  await h.page.evaluate(() => { location.hash = "#train"; }); await h.page.waitForTimeout(300); await h.ev("openTools()"); await h.page.waitForTimeout(300);
  const tl = await body(h); pc += "\n" + tl;
  check("PC Train tools: 'Click Later to move a lift to the end.'", /Click Later to move a lift to the end\./.test(tl), (tl.match(/[^\n]{0,10}Later to move[^\n]{0,10}/) || [""])[0]);
  check("PC: no text calls the page 'You'", !YOU.test(pc), (pc.match(YOU) || [])[0]);
  check("PC: no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // w.html: the shared workout page says what its button does
  h = await open({}); const link = await h.ev(`new URL("w.html", location.href.split("#")[0]).href + "#" + b64u(JSON.stringify(workoutData(1, "D1")))`);
  await h.page.goto(link); await h.page.waitForTimeout(300);
  const w = await h.page.evaluate(() => ({ t: document.body.innerText, title: document.title, og: document.querySelector("meta[property='og:title']").content }));
  check("w.html: no 'Steal' anywhere", !/Steal/i.test(w.t + w.title + w.og), w.title);
  check("w.html: heading says the exercises go into your session", /Add these exercises to your session/.test(w.t), w.t.slice(0, 120));
  await h.browser.close();
})();
