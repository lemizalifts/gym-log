/* Kyle 28 Dec, "Build all three": the guide on the finished-plan page lay over "Use this plan", so a new person's first tap on it did nothing.
   Now the button shows through the guide and works: the tap ends the guide and saves the plan. */
const { open, check } = require("../lib.js");
const ANS = { name: "Sam", gender: "male", std: "m", age: 30, act: "desk", goals: ["muscle"], styles: ["pump"], exp: "start", wdays: [0, 2, 4], days: 3, mins: 60, split: "fb3", focus: "bigger", wear: "None", kit: "full", hurt: "no" };
const empty = D => { D.log.forEach(v => { for (let k = 7; k < v.length; k++) if (k < 25 || k > 28) v[k] = ""; }); };
const at = (h, x, y) => h.page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e && e.closest("[data-act=pbuse]") ? "use" : e && e.closest(".gtip") ? "text" : e && e.closest("#guide") ? "guide" : "page"; }, [x, y]);
const mid = (h, q) => h.page.$eval(q, e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
const run = async (who, vp) => {
  const h = await open({ now: "2026-12-26T09:00:00", hash: "#today", vp, token: true, sheet: true, mut: empty, settings: { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, issues: [], issueType: {}, wdays: [], split: "", styles: [], name: "" }, ls: { "gl.onboarded": false, "gl.guides": {}, "gl.guideNew": 1, "gl.migCred2": { "friend-sheet": 1 } } });
  await h.ev(`(Object.assign(settings, ${JSON.stringify({ split: "fb3", wdays: [0, 2, 4], days: 3 })}), 1)`);
  await h.ev("showOnboarding()"); await h.page.waitForTimeout(700);
  await h.ev(`Object.assign(ob, ${JSON.stringify(ANS)}); ob.start = isoDay(obStarts()[0]); obFinish(); 1`);
  await h.page.waitForSelector("#guide p", { timeout: 20000 }); await h.page.waitForTimeout(300);
  check(`${who}: the first text says what to do`, /then (tap|click) Use this plan/i.test(await h.page.$eval("#guide p", p => p.textContent)), await h.page.$eval("#guide p", p => p.textContent));
  const n = +(await h.page.$eval("#guide .gnum", e => e.textContent)).split(" of ")[1], bad = [];
  for (let k = 1; k <= n; k++) {   // to the last step and no further: Done ends the guide
    const u = await at(h, ...await mid(h, "[data-act=pbuse]")), t = await at(h, ...await mid(h, "#guide [data-g=next]")), s = await at(h, ...await mid(h, "#guide [data-g=skip]"));
    await h.page.evaluate(() => new Promise(done => { scrollTo(0, document.body.scrollHeight); requestAnimationFrame(() => requestAnimationFrame(done)); })); await h.page.waitForTimeout(100);   // two frames: the guide moves with the scroll event, and a slow machine draws later than 100 ms
    const e = await at(h, ...await mid(h, "[data-act=pbuse]"));   // at the end of the page the button is higher
    if (u !== "use" || e !== "use" || t !== "text" || s !== "text") bad.push([k, u, e, t, s]);
    if (k < n) { await h.page.click("#guide [data-g=next]"); await h.page.waitForTimeout(60); }
  }
  check(`${who}: the button is free, and the text box is whole, on each of the ${n} steps`, n === 4 && !bad.length, bad);
  check(`${who}: the rest of the page stays covered`, await at(h, vp[0] / 2, 5) === "guide");
  check(`${who}: before the tap the example plan is still there`, await h.ev("planIsTemplate()"));
  if (who === "PC") {   // with the sessions closed the page is short, and the button is beside the part that step 2 lights
    await h.page.click("#guide [data-g=skip]"); await h.page.$$eval("#view .pbs", l => l.forEach(d => { d.open = false; }));
    await h.ev("scrollTo(0,0),1"); await h.page.click("[data-act=guide]"); await h.page.waitForSelector("#guide p"); await h.page.click("#guide [data-g=next]"); await h.page.waitForTimeout(500);
    const [lit, row] = await h.page.evaluate(() => [".gspot", "#view .pb1"].map(q => document.querySelector(q).getBoundingClientRect().height));
    check("PC, sessions closed: step 2 lights the whole row", lit >= row, [lit, row]);
  }
  await h.page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await h.page.waitForTimeout(200);
  const b = await h.page.$eval("[data-act=pbuse]", e => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + 4, b.bottom - 4]; });
  if (vp[1] > 400) check(`${who}: after a scroll to the end the whole button is still free`, await at(h, b[0], b[1]) === "use" && await at(h, b[0], b[2]) === "use", b);
  await h.page.mouse.click(...await mid(h, "[data-act=pbuse]")); await h.page.waitForTimeout(200);
  check(`${who}: one tap ends the guide`, !(await h.page.$("#guide p")) || !/this plan/i.test(await h.page.$eval("#guide p", p => p.textContent)));
  await h.page.waitForFunction(() => location.hash === "#today", null, { timeout: 15000 }).catch(() => {});
  check(`${who}: and the plan is in the sheet`, await h.ev("location.hash") === "#today" && !(await h.ev("planIsTemplate()")));
  check(`${who}: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
};
(async () => { await Promise.all([run("phone", [390, 844]), run("small phone", [320, 568]), run("old iPhone", [375, 667]), run("phone on its side", [844, 390]), run("PC", [1440, 900])]); })();
