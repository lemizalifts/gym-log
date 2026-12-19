// Motion group "planme" (lab 2 and 3 picks on the real app). PN6 Save plan prints rows into a sheet icon, PL2 reordered
// exercises slide like tiles, YU1 initials stamp into the avatar once, ME3 weight unit number rolls kg -> lb, SI1 ring then
// tick on the Google button, SI11 failed sign-in says why and retries, SY10 update badge on the PC logo, NV12/OB25 install
// row folds out of the icon and the icon drops, CA9 breathing ring and talk test on the cardio effort buttons.
// PN13 (weeks staircase) and PN14 (week note fold) are BLOCKED: Plan > Build has no weeks row and the app has no week note.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const anims = (h, sel) => h.page.evaluate(s => { const e = document.querySelector(s); return e ? e.getAnimations().length : -1; }, sel);
(async () => {
  // ---- YU1 avatar, PN6 save plan, PL2 tiles (phone) ----
  let h = await open({ hash: "#plan" });
  await h.page.waitForTimeout(300);
  ok(await h.ev('ls.get("gl.moIni")') === await h.ev("initials()"), "YU1 the first open stamps the initials once and remembers them");
  await h.ev("render(); 1"); await h.page.waitForTimeout(30);
  ok(await anims(h, ".avatar .mo-ini") === 0, "YU1 an ordinary render does not stamp again");
  await h.ev('settings.name = "Zed Quinn"; render(); 1'); await h.page.waitForTimeout(60);
  const yu = await h.page.evaluate(() => { const s = document.querySelector(".avatar .mo-ini"); return { t: s.textContent, a: s.getAnimations().length }; });
  ok(yu.t === "ZQ" && yu.a > 0, "YU1 new initials stamp into the avatar circle " + JSON.stringify(yu));

  await h.ev("openPlanEditor(); ped.locked = false; drawPlanEditor(); 1"); await h.page.waitForTimeout(400);
  const names = () => h.page.evaluate(() => [...document.querySelectorAll("#pled .pedsess")[0].querySelectorAll(".pedex>span")].map(e => e.textContent.trim()));
  const n0 = await names();
  await h.page.evaluate(() => document.querySelector('#pled [data-ped=dn][data-s="0"][data-x="0"]').click()); await h.page.waitForTimeout(40);
  const pl = await h.page.evaluate(() => { const r = document.querySelectorAll("#pled .pedsess")[0].querySelectorAll(".pedex"); return [r[0].getAnimations().length, r[1].getAnimations().length]; });
  const n1 = await names();
  ok(n1[0] === n0[1] && n1[1] === n0[0], "PL2 the two exercises swapped places");
  ok(pl[0] > 0 && pl[1] > 0, "PL2 both rows slide to their new places (FLIP) " + JSON.stringify(pl));

  await h.ev('savePlanEditor = async () => { throw { msg: "Could not save the plan." }; }; 1');
  await h.page.evaluate(() => document.querySelector("#pled [data-act=pedsave]").click()); await h.page.waitForTimeout(200);
  ok(!(await h.page.$("#pled .mo-shp")) && /Could not save/.test(await h.page.textContent("#pled")), "PN6 a failed save shows no sheet icon");
  await h.ev("savePlanEditor = async () => {}; 1");
  await h.page.evaluate(() => document.querySelector("#pled [data-act=pedsave]").click()); await h.page.waitForTimeout(300);
  const pn = await h.page.evaluate(() => { const s = document.querySelector("#pled .mo-shp"); return s ? { rows: s.querySelectorAll("i").length, a: s.querySelectorAll("i")[3].getAnimations().length, open: document.querySelector("#pled").classList.contains("on") } : null; });
  ok(pn && pn.rows === 4 && pn.a > 0 && pn.open, "PN6 after the save the rows print into the sheet icon " + JSON.stringify(pn));
  await h.page.screenshot({ path: "/tmp/planme/pn6.png" });
  await h.page.waitForTimeout(900);
  ok(!(await h.ev('$("pled").classList.contains("on")')), "PN6 the editor closes after the tick (under 1.2 s)");
  ok(!h.errs.length, "plan: no page errors " + h.errs.join(" | "));
  await h.browser.close();

  // ---- less motion: end states, no animation ----
  h = await open({ hash: "#plan", settings: { motion: "less" } });
  ok(await anims(h, ".avatar .mo-ini") === 0 && await h.ev('ls.get("gl.moIni")') === await h.ev("initials()"), "YU1 with less motion: initials shown, no stamp");
  await h.ev("openPlanEditor(); savePlanEditor = async () => {}; 1"); await h.page.waitForTimeout(400);
  await h.page.evaluate(() => document.querySelector("#pled [data-act=pedsave]").click()); await h.page.waitForTimeout(150);
  ok(!(await h.ev('$("pled").classList.contains("on")')), "PN6 with less motion the editor closes at once");
  await h.browser.close();

  // ---- CA9 cardio effort (320 px) ----
  h = await open({ hash: "#plan/cardio", vp: [320, 700] });
  await h.page.waitForTimeout(300);
  const ring = () => h.page.evaluate(() => { const b = document.querySelector(".cl-seg[data-cd=e] button.on"), c = getComputedStyle(b, "::before"); return { v: b.dataset.v, n: c.animationName, d: c.animationDuration, w: c.width, t: document.querySelector("#cdTalk").textContent, sw: document.documentElement.scrollWidth }; });
  let c = await ring();
  ok(c.n === "mo-breathe" && c.d === "3s" && c.t === "Talk test: you can talk in full sentences.", "CA9 Easy: the ring breathes slowly and the talk test line is a sentence " + JSON.stringify(c));
  await h.page.evaluate(() => document.querySelector('.cl-seg[data-cd=e] button[data-v=hard]').click()); await h.page.waitForTimeout(100);
  c = await ring();
  ok(c.v === "hard" && c.d === "0.8s" && c.t === "Talk test: you can say only a few words at a time.", "CA9 Hard: faster breathing and the line changes " + JSON.stringify(c));
  ok(c.sw <= 320, "CA9 nothing runs off the side at 320 px");
  await h.page.evaluate(() => document.querySelector(".cl-seg[data-cd=e]").scrollIntoView({ block: "center" }));
  await h.page.screenshot({ path: "/tmp/planme/ca9-320.png" });
  ok(!h.errs.length, "cardio: no page errors " + h.errs.join(" | "));
  await h.browser.close();

  // ---- SI1 ring and SI11 offline retry (320 px) ----
  h = await open({ hash: "#today", vp: [320, 700] });
  await h.ev('window.__si = 0; signIn = () => { window.__si++; }; showSignIn(); 1'); await h.page.waitForTimeout(100);
  await h.page.click("[data-act=signin]"); await h.page.waitForTimeout(80);
  const si = await h.page.evaluate(() => { const b = document.querySelector("[data-act=signin]"), r = b.querySelector(".mo-gr"); return { bo: getComputedStyle(b).opacity, w: b.classList.contains("mo-gwait"), n: getComputedStyle(r).animationName, o: getComputedStyle(r).opacity, c: window.__si }; });
  ok(si.bo === "1" && si.w && si.n === "mo-gspin" && si.o === "1" && si.c === 1, "SI1 a tap keeps the button on screen, starts the ring round the G and asks Google " + JSON.stringify(si));
  await h.ev("showSignIn(); 1");
  await h.page.context().setOffline(true);
  await h.page.click("[data-act=signin]"); await h.page.waitForTimeout(250);
  const off = await h.page.evaluate(() => { const b = document.querySelector("[data-act=signin]"); return { t: b.textContent.trim(), c: b.classList.contains("mo-off"), n: getComputedStyle(b.querySelector(".mo-gr")).animationName, why: document.querySelector("#moGwhy")?.textContent, si: window.__si, sw: document.documentElement.scrollWidth }; });
  ok(off.t === "No internet" && off.c && off.n === "mo-gcount" && off.si === 1, "SI11 no internet: the button says so and a ring counts down " + JSON.stringify(off));
  ok(/tries again by itself/.test(off.why || "") && off.sw <= 320, "SI11 one plain line says it retries; nothing runs off at 320 px");
  await h.page.screenshot({ path: "/tmp/planme/si11-320.png" });
  await h.page.context().setOffline(false); await h.page.waitForTimeout(5200);
  ok(await h.ev("window.__si") === 2, "SI11 back online, it tries again by itself after the countdown");
  ok(!h.errs.length, "sign-in: no page errors " + h.errs.join(" | "));
  await h.browser.close();

  // SI1 tick: back from Google signed in on a phone with nothing saved yet
  h = await open({ hash: "#access_token=t&expires_in=3600&state=abc", ls: { "gl.cache": null, "gl.authstate": { n: "abc", route: "#today", silent: false } }, mode: "hang" });
  const tk = await h.page.evaluate(() => { const b = document.querySelector("[data-act=signin]"); return b ? { in: b.classList.contains("mo-in"), t: b.textContent.trim(), o: getComputedStyle(b.querySelector(".mo-gt")).opacity } : null; });
  ok(tk && tk.in && tk.t === "Signed in" && tk.o === "1", "SI1 back from Google: the G turns into a tick " + JSON.stringify(tk));
  ok(!h.errs.length, "sign-in tick: no page errors " + h.errs.join(" | "));
  await h.browser.close();

  // SI11 Google said no
  h = await open({ hash: "#today", ls: { "gl.cache": null, "gl.authErr": { e: "access_denied", t: Date.now(), silent: false } } });
  const no = await h.page.evaluate(() => document.querySelector("[data-act=signin] .mo-gtx")?.textContent);
  ok(no === "Google said no", "SI11 Google said no: the button text says so (" + no + ")");
  await h.browser.close();

  // ---- ME3 + NV12/OB25 in setup (phone) ----
  h = await open({ hash: "#today", ls: { "gl.onboarded": false } });
  await h.page.waitForTimeout(300);
  await h.ev('ob.wu = "kg"; ob.wkg = 80; ob.step = OB.indexOf("weight"); obShow(true); 1'); await h.page.waitForTimeout(200);
  await h.page.evaluate(() => document.querySelector('[data-obu=wu] button[data-v=lb]').click()); await h.page.waitForTimeout(150);
  const mid = await h.page.textContent("#obRead");
  await h.page.waitForTimeout(600);
  const end = await h.page.textContent("#obRead");
  ok(/^\d+ lb$/.test(mid) && +mid.split(" ")[0] < 176 && end === "176 lb", "ME3 kg to lb: the number rolls up to 176 lb (" + mid + " -> " + end + ")");
  await h.ev('window.__acc = 0; obInstall = { prompt() {}, userChoice: new Promise(r => setTimeout(() => { window.__acc = 1; r({ outcome: "accepted" }); }, 300)) }; ob.step = OB.indexOf("phone"); obShow(true); 1');
  await h.page.waitForTimeout(150);
  const nv = await h.page.evaluate(() => { const r = document.querySelector(".mo-ins"); return r ? { n: getComputedStyle(r.querySelector("div")).animationName, ic: !!r.querySelector("img.mo-insic"), add: !!r.querySelector("[data-ob=install]") } : null; });
  ok(nv && nv.n === "mo-insfold" && nv.ic && nv.add, "NV12 the install row folds out of the app icon " + JSON.stringify(nv));
  await h.page.screenshot({ path: "/tmp/planme/nv12.png" });
  await h.page.evaluate(() => document.querySelector("[data-ob=install]").click()); await h.page.waitForTimeout(400);
  ok(await anims(h, ".mo-insic") > 0, "OB25 install accepted: the icon drops into place");
  await h.page.waitForTimeout(900);
  ok(!(await h.page.$(".mo-ins")), "OB25 after the drop the row shows the installed state (no Add button)");
  ok(!h.errs.length, "setup: no page errors " + h.errs.join(" | "));
  await h.browser.close();

  // ---- SY10 update badge (PC) ----
  h = await open({ hash: "#plan", vp: [1280, 800] });
  await h.page.waitForTimeout(300);
  ok(await h.ev("document.documentElement.classList.contains('dsk')"), "PC layout is on");
  ok(/controllerchange[^\n]*else if \(hadSW\) moUpd\(\)/.test(require("fs").readFileSync(require("path").join(__dirname, "../../../app.js"), "utf8")), "SY10 the service worker's new-version signal (controllerchange) calls moUpd");
  await h.ev("moUpd(); render(); 1"); await h.page.waitForTimeout(100);
  const sy = await h.page.evaluate(() => { const a = document.querySelector("#side .brand"), c = getComputedStyle(a, "::after"); return { n: c.animationName, ct: c.content, t: a.title, tx: a.textContent }; });
  ok(sy.n === "mo-gspin" && sy.ct !== "none" && /new version is ready/.test(sy.t) && /new version ready/.test(sy.tx), "SY10 the logo has a spinning arrow badge and says why " + JSON.stringify(sy));
  await h.page.screenshot({ path: "/tmp/planme/sy10-pc.png" });
  const nav = h.page.waitForEvent("framenavigated", { timeout: 3000 }).then(() => true, () => false);
  await h.page.click("#side .brand");
  ok(await nav, "SY10 a click on the logo reloads into the new version");
  await h.page.waitForTimeout(400);
  ok(!h.errs.length, "PC: no page errors " + h.errs.join(" | "));
  await h.browser.close();
  process.exit(fail ? 1 : 0);
})();
