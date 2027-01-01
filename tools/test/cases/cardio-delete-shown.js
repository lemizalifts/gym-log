// The cross of a cardio session deletes the session that it stands beside, also when the sheet is read under the finger and the list changes places.
const { open, until, check } = require("../lib.js"), S = (d, t, m) => [d, t, String(m), "easy", "", "", "08:00", "", "", "", ""], E = Array(11).fill("");
const A = S("2026-12-21", "Run", 20), B = S("2026-12-20", "Bike", 45), R = S("2026-12-19", "Row", 30), W = S("2026-12-21", "Swim", 15);
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#plan/cardio", token: true, sheet: true }), list = () => h.sheet.read("Cardio!A2:K6").filter(v => v && v[0]).map(v => v[1] + v[2]).join();
  await until(h, "D && !queue.length", 9000); await h.ev("cardioTab().then(() => 1)");
  // first = the sheet as the page shows it, then = the sheet that is read while the finger is down on the cross of the first session
  const tap = async (first, then) => {
    h.sheet.write("Cardio!A2:K5", first, "RAW"); await h.ev("loadCardio().then(() => (render(), 1))"); await h.page.waitForTimeout(900);
    const b = h.page.locator("[data-cddel]").first(); await b.scrollIntoViewIfNeeded(); await h.page.waitForTimeout(200); const x = await b.boundingBox();
    await h.page.mouse.move(x.x + x.width / 2, x.y + x.height / 2); await h.page.mouse.down(); h.sheet.write("Cardio!A2:K5", then, "RAW"); await h.ev("loadCardio().then(() => 1)");
    await h.page.mouse.up(); await h.page.waitForTimeout(300); await until(h, "!queue.length && !flushing", 9000); await h.page.waitForTimeout(300); return list(); };
  let v = await tap([A, B, R, E], [W, A, B, R]); check("another phone added a session: the cross deletes the one that it showed", v === "Swim15,Bike45,Row30", v);
  v = await tap([A, B, R, E], [B, R, E, E]); check("another phone deleted that session: the cross deletes no other one", v === "Bike45,Row30", v);
  check("and the page shows the new list", await h.ev(`[...document.querySelectorAll(".cditem b")].map(e => e.textContent).join()`) === "Bike · 45 min,Row · 30 min", await h.ev(`[...document.querySelectorAll(".cditem b")].map(e => e.textContent).join()`));
  v = await tap([B, B, R, E], [B, B, R, E]); check("two sessions that are alike: one goes", v === "Bike45,Row30", v);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
