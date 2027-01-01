// The cross of a cardio session deletes the session that it stands beside, also when the sheet is read under the finger and the list changes places.
const { open, until, check } = require("../lib.js"), S = (d, t, m) => [d, t, String(m), "easy", "", "", "08:00", "", "", "", ""], E = Array(11).fill("");
const A = S("2026-12-23", "Run", 20), B = S("2026-12-22", "Bike", 45), R = S("2026-12-21", "Row", 30), W = S("2026-12-23", "Swim", 15);
(async () => {
  const h = await open({ now: "2026-12-23T09:00:00", hash: "#plan/cardio", token: true, sheet: true }), list = () => h.sheet.read("Cardio!A2:K6").filter(v => v && v[0]).map(v => v[1] + v[2]).join();
  await until(h, "D && !queue.length", 9000); await h.ev("cardioTab().then(() => 1)");
  // first = the sheet as the page shows it, then = the sheet that is read while the finger is down on the cross of the first session
  const tap = async (first, then, twice, last) => {
    h.sheet.write("Cardio!A2:K5", first, "RAW"); await h.ev("loadCardio().then(() => (render(), 1))"); await h.page.waitForTimeout(900);
    const b = h.page.locator("[data-cddel]")[last ? "last" : "first"](); await b.scrollIntoViewIfNeeded(); await h.page.waitForTimeout(200); const x = await b.boundingBox();
    await h.page.mouse.move(x.x + x.width / 2, x.y + x.height / 2); await h.page.mouse.down(); h.sheet.write("Cardio!A2:K5", then, "RAW"); await h.ev("loadCardio().then(() => 1)");
    await h.page.mouse.up(); await h.page.waitForTimeout(150); if (twice) await h.page.mouse.click(x.x + x.width / 2, x.y + x.height / 2); await h.page.waitForTimeout(300); await until(h, "!queue.length && !flushing", 9000); await h.page.waitForTimeout(300); return list(); };
  let v = await tap([A, B, R, E], [W, A, B, R]); check("another phone added a session: the cross deletes the one that it showed", v === "Swim15,Bike45,Row30", v);
  v = await tap([A, B, R, E], [B, R, E, E]); check("another phone deleted that session: the cross deletes no other one", v === "Bike45,Row30", v);
  check("and the page shows the new list", await h.ev(`[...document.querySelectorAll(".cditem b")].map(e => e.textContent).join()`) === "Bike · 45 min,Row · 30 min", await h.ev(`[...document.querySelectorAll(".cditem b")].map(e => e.textContent).join()`));
  v = await tap([A, B, R, E], [B, R, E, E], 1); check("a double tap on a session that is gone deletes no other one", v === "Bike45,Row30", v);
  const N = (t, m, x) => { const r = S("2026-12-23", "Run", m); r[6] = t; r[4] = x; return r; };
  v = await tap([N("08:00", 20, "'-10% slope"), B, R, E], [N("8:00:00", "20.0", "-10% slope"), B, R, E]); check("the sheet gives the same session in another form: the first tap deletes it", v === "Bike45,Row30", v);
  { const d = N("08:00", 20, ""); d[0] = "23/12/2026"; v = await tap([N("08:00", 20, ""), B, R, E], [d, B, R, E]); check("the sheet gives the date in another form: the first tap deletes it", v === "Bike45,Row30", v); }
  v = await tap([N("08:00:30", 20, ""), B, R, E], [W, N("8:00:30 AM", 20, ""), B, R]); check("the sheet gives the time in another form: the first tap deletes it", v === "Swim15,Bike45,Row30", v);
  v = await tap([N("08:00", 20, "5.1"), B, R, E], [N("08:00", 20, "5.10"), B, R, E]); check("that session is gone and another one has almost the same details: nothing is deleted", v === "Run20,Bike45,Row30", v);
  // typed in the sheet by hand: the app reads the same number or no time in both
  for (const [i, a, b] of [[6, "morning", "evening"], [6, "07.30", "18.30"], [6, "08:00:10", "08:00:50"], [5, "130-140", "130-160"], [2, "20", "20 (hill)"], [2, "20", "20.0"], [4, "5.1", "5.10"], [0, "2026-12-23 18:00", "2026-12-23 08:00"]]) { const P = N("08:00", 20, ""), Q = P.slice(); P[i] = a; Q[i] = b; await tap([P, Q, E, E], [P, Q, E, E], 0, 1); v = h.sheet.read("Cardio!A2:K5").filter(z => z && z[0]).map(z => z[i]).join(); check(`two sessions, ${a} and ${b}: the cross deletes its own one`, v === a, v); }
  v = await tap([N("08:00", 20, "a\r\nb"), B, R, E], [W, N("08:00", 20, "a\r\nb"), B, R]); check("a line break in the details: the first tap deletes it", v === "Swim15,Bike45,Row30", v);
  v = await tap([B, B, R, E], [B, B, R, E]); check("two sessions that are alike: one goes", v === "Bike45,Row30", v);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
