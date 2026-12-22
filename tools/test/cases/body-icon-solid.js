/* Kyle's picks DS5 B and DS6 B (22 Dec 2026): the Calisthenics icon is solid in the hold menu (20 px) and the PC type bar
   (16 px); setup and the Train card keep the detailed icon. Both files are in the offline list. */
const { open, check } = require("../lib.js"); const fs = require("fs"), path = require("path");
const REPO = path.resolve(__dirname, "..", "..", ".."), NOW = "2026-12-21T09:00:00";
const mask = (h, sel) => h.page.evaluate(s => { const e = document.querySelector(s + " .icbody"), m = e && getComputedStyle(e).maskImage; return m ? m.replace(/.*\//, "").replace(/["')]+$/, "") : "none"; }, sel);
(async () => {
  const sw = fs.readFileSync(path.join(REPO, "sw.js"), "utf8");
  for (const f of ["body-type.svg", "body-solid.svg"]) check(f + " exists and works offline", fs.existsSync(path.join(REPO, "icons", f)) && sw.includes(`"./icons/${f}"`));
  const train = { now: NOW, hash: "#train", token: true, settings: { styles: ["pump"], trMode: "body" } };
  const h = await open({ ...train, touch: true }); await h.page.waitForSelector(".trempty");
  check("phone Train card: detailed", await mask(h, ".trempty") === "body-type.svg");
  await h.ev('(holdOpen(document.querySelector("#tabs a[data-r=train]")), 1)'); await h.page.waitForSelector(".holdm .icbody");
  check("phone hold menu: solid", await mask(h, ".holdm") === "body-solid.svg", await mask(h, ".holdm"));
  check("no errors on the phone", !h.errs.length, h.errs); await h.browser.close();
  const d = await open({ ...train, vp: [1440, 900] }); await d.page.waitForSelector(".trempty");
  check("PC type bar: solid", await mask(d, "#trsw") === "body-solid.svg", await mask(d, "#trsw"));
  check("PC Train card: detailed", await mask(d, ".trempty") === "body-type.svg"); await d.browser.close();
  const s = await open({ ls: { "gl.onboarded": false } });
  await s.ev('ob.goals = ["strength"]; ob.styles = []; ob.dir = 1; ob.step = OB.indexOf("style"); obShow(); 1'); await s.page.waitForSelector(".obsty .icbody");
  check("phone setup: detailed", await mask(s, ".obsty") === "body-type.svg"); await s.browser.close();
  const p = await open({ ls: { "gl.onboarded": false }, vp: [1440, 900] }); await p.page.waitForSelector("#onboard.obpc .op-rail");
  await p.ev('ob.goals = ["fitness"]; ob.styles = []; ob.pc = 3; obpApi.obpShow(); 1'); await p.page.waitForSelector(".op-sty .icbody");
  check("PC setup: detailed", await mask(p, ".op-sty") === "body-type.svg"); await p.browser.close();
})();
