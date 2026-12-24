/* Smoke test: every page draws from the seed, one set can be logged, no page errors. Run: node tools/test/smoke.js */
const { open, check, logSet } = require("./lib.js");
(async () => {
  const h = await open({ now: "2026-12-14T09:00:00", token: true });
  for (const r of ["today", "train", "progress", "progress/strength", "progress/body", "plan", "plan/program", "plan/machines", "plan/cardio", "plan/build", "me"]) {
    await h.page.evaluate(x => { location.hash = "#" + x; }, r); await h.page.waitForTimeout(250);
    await h.page.waitForFunction(() => document.querySelector("#view").innerText.length > 40, null, { timeout: 8000 }).catch(() => {});   // plan.js and cardio.js load on first use
    check("page " + r, (await h.page.locator("#view").innerText()).length > 40);
  }
  check("plan rows read", (await h.ev("rows.length")) > 300, await h.ev("rows.length"));
  await h.page.evaluate(() => { location.hash = "#train"; }); await h.page.waitForTimeout(250);
  await h.ev("curEx = 0; render()"); await h.page.waitForTimeout(250);
  const i = await h.ev("rows.indexOf(dayRows(week, day)[0])"); await logSet(h, i, 0, 8, 2, 100); await h.page.waitForTimeout(500);
  check("a set is logged", (await h.ev("loggedSets(rows[" + i + "])")) === 1);
  check("the set is sent to the sheet", h.writes.some(w => /Log!H/.test(w || "")), h.writes.length);
  check("no page errors", !h.errs.length, h.errs.slice(0, 5));
  await h.browser.close();
})();
