// NX3 A (Kyle 21 Dec 13:02): the first visit to Today, Train, Progress and Plan shows a spotlight guide with Skip and Next.
// It shows once per page; the ? button next to settings plays it again.
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ hash: "#today", ls: { "gl.guides": {} } }); await h.page.waitForTimeout(1400);
  const g = () => h.ev(`(() => { const d = document.getElementById("guide"); if (!d) return null; const s = d.querySelector(".gspot").getBoundingClientRect(), t = d.querySelector(".gtip").getBoundingClientRect();
    return { num: d.querySelector(".gnum").textContent, text: d.querySelector("p").textContent, next: d.querySelector("[data-g=next]").textContent, over: s.bottom > t.top && s.top < t.bottom, inView: t.top >= 0 && t.bottom <= innerHeight }; })()`);
  let a = await g();
  // Kyle 21 Dec (Feedback row 3): step 1 now says what the page is for, with nothing lit; the lit steps start at step 2.
  check("first visit to Today: the guide opens on step 1, which says what Today is", a && /^1 of [5-9]$/.test(a.num) && /^Today is/.test(a.text) && a.inView, a);
  await h.page.click("#guide [data-g=next]"); await h.page.waitForTimeout(400); a = await g();   // after the 0.25 s move
  check("Next goes to step 2", a && /^2 of/.test(a.num), a);
  check("the card does not cover the lit part and is on screen", a && !a.over && a.inView, a);
  await h.ev("(render(), 1)"); await h.page.click("#guide [data-g=next]"); await h.page.waitForTimeout(400); a = await g();
  check("after a redraw the next step still lights a part of the page", a && /^3 of/.test(a.num) && !(await h.ev(`document.querySelector("#guide .gspot").getBoundingClientRect().width < 40`)), a);
  await h.page.click("#guide [data-g=skip]"); a = await g();
  check("Skip closes it", a === null, a);
  await h.page.evaluate(() => { location.hash = "#plan"; }); await h.page.waitForTimeout(300); await h.page.evaluate(() => { location.hash = "#today"; }); await h.page.waitForTimeout(1400);
  check("it does not come back by itself on the next visit", (await g()) === null);
  await h.page.click("#top .gdbtn"); await h.page.waitForTimeout(200); a = await g();
  check("the ? button plays it again from step 1", a && /^1 of/.test(a.num), a);
  await h.page.keyboard.press("Escape"); check("Escape closes it", (await g()) === null);
  for (const r of ["train", "progress", "plan"]) {
    await h.page.evaluate(r => { location.hash = "#" + r; }, r); await h.page.waitForTimeout(1600); a = await g();
    check(`first visit to ${r}: the guide opens`, a && /^1 of/.test(a.num), a);
    if (a) { let n = 0; while ((await g()) && n++ < 14) await h.page.click("#guide [data-g=next]"); check(`${r}: Done on the last step closes it`, (await g()) === null); }
  }
  await h.page.evaluate(() => { location.hash = "#me"; }); await h.page.waitForTimeout(800);
  check("Me has no guide and no ? button", (await g()) === null && !(await h.ev(`!!document.querySelector("#top .gdbtn")`)));
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  const ag = await open({ hash: "#today", ls: { "gl.guides": {} }, settings: { ageOk: null } }); await ag.page.waitForTimeout(1400);
  check("the guide waits while the age question is open", await ag.ev(`!!document.getElementById("agegate") && !document.getElementById("guide") && !(ls.get("gl.guides", {}) || {}).today`));
  await ag.browser.close();
  const p = await open({ hash: "#today", ls: { "gl.guides": {} }, vp: [320, 640] }); await p.page.waitForTimeout(1400);
  const w = await p.ev(`[document.documentElement.scrollWidth, !!document.getElementById("guide"), [...document.querySelectorAll("#top .tbtns > *")].map(e => Math.round(e.getBoundingClientRect().right)).pop()]`);
  check("320 px phone: no sideways scroll, the header buttons fit, the guide opens", w[0] <= 320 && w[2] <= 320 && w[1], w);
  await p.page.screenshot({ path: "/tmp/nx3-320.png" }); await p.browser.close();
})();
