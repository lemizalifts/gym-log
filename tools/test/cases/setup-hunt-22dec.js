// New-user setup hunt, 22 Dec (1.274.0): bugs found by doing what new people do (odd names, "none" as a gym, skipping
// setup) and by a first week that starts on a day other than Monday.
const { open, check } = require('../lib.js');
const { onboard, importPlan } = require('../friends.js');
const FRIEND = { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, ageOk: null };
const OB_STEP = d => ["hello", "name", "gender"][d.step];
const fresh = o => open(Object.assign({ now: "2026-12-22T08:00:00", token: true, settings: FRIEND, ls: { "gl.onboarded": false } }, o));
(async () => {
  // 1. Today opens on today after setup. Before: Today was drawn behind setup with the template's start date, setup moved
  //    Week 1 start, and Today kept the old row number, so it showed Thu 31 Dec "Week 2" and a weight typed there went to 31 Dec.
  { const h = await fresh(); await onboard(h, { wdays: [0, 2, 4], start: "2026-12-23", split: "own" });
    await h.page.evaluate(() => location.hash = "#today"); await h.page.waitForTimeout(600);
    const t = await h.ev("({ shown: isoOf(dateForIndex(tDay)), today: isoOf(today0()) })");
    check("Today shows today's date after setup, not a later one", t.shown === t.today, t);
    check("no page errors (1)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
  // 2. "I have used it before" on the first page: the age question shows at once. Before: it showed only after a reload.
  { const h = await fresh(); await h.page.evaluate(() => document.getElementById("obSkip").click()); await h.page.waitForTimeout(900);
    check("skipping setup asks the age question in the same visit", await h.page.evaluate(() => !!document.getElementById("agegate")));
    await h.browser.close(); }
  // 3. "none", "N/A", "-" or an invisible character in the optional gym box is not saved as a gym called "none".
  for (const g of ["none", "N/A", "-", "\u200b"]) { const h = await fresh(); await onboard(h, { gym: g, split: "own" });
    const r = await h.ev("({ gyms: gyms().map(x => x.name), skip: settings.gymSkip || '' })");
    check(`gym box "${g === "\u200b" ? "zero-width space" : g}" makes no gym and counts as skipped`, !r.gyms.length && !!r.skip, r); await h.browser.close(); }
  // 4. A name made only of invisible characters (zero-width spaces, right-to-left marks) is not accepted, and control
  //    characters are taken out of a real name. Before: setup went on and the avatar circle was blank.
  { const h = await fresh(); await h.page.locator("#obGo").click(); await h.page.waitForTimeout(650);
    await h.page.fill("#obName", "\u200b\u200b\u202e"); await h.page.waitForTimeout(200);
    check("an invisible name keeps Continue off", await h.ev("document.getElementById('obGo').disabled"));
    await h.browser.close(); }
  { const h = await fresh(); await onboard(h, { name: "\u202eSam\u200b", split: "own" });
    const n = await h.ev("settings.name"); check("control characters are taken out of the saved name", n === "Sam", n); await h.browser.close(); }
  // 4b. Every page turn keeps the answers on the phone. Before: only going to the background did, so a browser crash or a
  //     flat battery mid-setup sent the person back to an earlier page with older answers.
  { const h = await fresh(); await h.page.locator("#obGo").click(); await h.page.waitForTimeout(650);
    await h.page.fill("#obName", "Ria"); await h.page.locator("#obGo").click(); await h.page.waitForTimeout(650);
    const d = await h.ev("(ls.get('gl.obDraft') || {})"); check("the setup draft holds the name and the page just reached", d.name === "Ria" && OB_STEP(d) === "gender", { name: d.name, step: d.step });
    await h.browser.close(); }
  // 4c. The same on a PC, whose setup has its own pages. Before: a browser crash lost every answer.
  { const h = await open({ ls: { "gl.onboarded": false }, vp: [1440, 900] }), p = h.page; await p.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 });
    const go = async () => { await p.click("#onboard .op-page:not(.leaving) #obpGo"); await p.waitForTimeout(500); };
    await go(); await p.fill("#obpName", "Ria"); await p.click("[data-pk=gender][data-v=female]"); await p.fill("[data-tn=by]", "1990"); await p.dispatchEvent("[data-tn=by]", "input"); await go();
    const d = await h.ev("(ls.get('gl.obDraft') || {})"); check("PC setup: the draft holds the name and the page just reached", d.name === "Ria" && d.pc === 2, { name: d.name, pc: d.pc });
    check("no page errors (4c)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
  // 5. Initials: an emoji name keeps its whole emoji, punctuation is not an initial ("<S" and 'O"' before).
  { const h = await open({});
    const r = await h.ev(`[["\u{1F468}\u200d\u{1F469}\u200d\u{1F467}", "\u{1F468}\u200d\u{1F469}\u200d\u{1F467}"], ['O\\'Neil "Bob"', "OB"], ["Sam\\tLee", "SL"], ["- Sam :)", "S"], ["Anna-Lena Ruiz", "AR"]].map(([n, want]) => { settings.name = n; return [n, initialsOf(settings.name, "M"), want]; })`);
    r.push(["setup avatar of \u{1F600} Sam", await h.ob(`obInitials("\u{1F600} Sam")`), "\u{1F600}S"]);
    r.forEach(([n, got, want]) => check(`initials of ${JSON.stringify(n)} = ${want}`, got === want, got)); await h.browser.close(); }
  // 6. Their own days with a first session on a Wednesday (Mon, Wed, Fri): D1 = Wed, D2 = Fri, D3 = Mon. Before: dates came
  //    from D1..D6 = day 1..6 of the block week, so Fri's session was dated Thu and Mon's Fri.
  { const h = await fresh(); await onboard(h, { wdays: [0, 2, 4], start: "2026-12-23", split: "own" }); await importPlan(h, 0);
    const days = await h.ev(`["D1", "D2", "D3"].map(d => isoOf(dateForIndex(sessIdx(1, d))))`);
    check("session dates follow their days: Wed 23, Fri 25, Mon 28 Dec", days.join() === "2026-12-23,2026-12-25,2026-12-28", days);
    await h.ev(`(() => { const x = dayRows(1, "D1")[0]; x.s[0].reps = "10"; x.s[0].rir = "2"; x.load = "20"; return 1; })()`);
    await h.page.clock.setSystemTime(new Date("2026-12-26T10:00:00"));
    const p = await h.ev(`({ d3past: sessPast(1, "D3"), d2past: sessPast(1, "D2") })`);
    check("on Sat 26 Fri's session is past and Mon's is not", p.d2past && !p.d3past, p);
    await h.page.evaluate(() => location.hash = "#train"); await h.ev(`week = 1; day = "D1"; render(); 1`); await h.page.waitForTimeout(600);
    const sd = await h.page.evaluate(() => (document.querySelector(".sdnext") || {}).textContent || "");
    check("the done screen does not say every session this week is done while Mon's is still to come", !/Every session this week is done/.test(sd) && /Mon/.test(sd), sd);
    await h.page.clock.setSystemTime(new Date("2026-12-27T19:00:00"));
    await h.page.evaluate(() => location.hash = "#progress/review"); await h.page.waitForTimeout(1500);
    const miss = await h.page.evaluate(() => [...document.querySelectorAll(".rimiss b")].map(b => b.textContent));
    check("Sunday review lists only Fri's session as missed, not Mon's that is still to come", miss.length === 1 && /^Fri/.test(miss[0]), miss);
    const lab = await h.page.evaluate(() => [...document.querySelectorAll(".riweek span")].map(s => s.textContent).join(" "));
    check("the review's week strip starts on their first day (Wed)", /^Wed/.test(lab), lab);
    await h.ev(`(() => { const y = dayRows(1, "D2")[0]; y.s[0].reps = "8"; y.s[0].rir = "2"; y.load = "30"; return 1; })()`);
    const csv = await h.imp("setsCsv().split('\\n').filter(l => / D2,/.test(l))[0] || ''"); check("the export dates Fri's sets 2026-12-25", /^2026-12-25/.test(csv), csv);
    check("a new person needs no move of old session times", await h.ev("settings.sessColFix === 1"));
    // a friend set up before this fix: enjoyment, end time and minutes of D2 (Fri) and D3 (Mon) sit on the old rows (Thu, Fri)
    await h.ev(`(() => { setTab = undefined; setTabFail = 1; delete settings.sessColFix; const C = ["BN", "BO", "BP"].map(colIdx), put = (i, v) => { const r = D.daily[i] || (D.daily[i] = []); while (r.length <= C[2]) r.push(""); C.forEach((c, k) => { r[c] = v[k]; }); };
      put(4 + 1, ["4", "18:40", "52"]); put(4 + 2, ["5", "19:45", "61"]); fixSessCols(); return 1; })()`);
    check("the move waits while the sheet's settings tab is not read yet", await h.ev(`!settings.sessColFix && String(D.daily[5][colIdx("BO")]) === "18:40"`));
    const w0 = h.writes.length, moved = x => /Daily!BN/.test(x), whole = x => moved(x) && /'App settings'!A2/.test(x) && /sessColFix/.test(x);
    const one = await h.ev(`(() => { setTab = true; setTabFail = 0; const a = ls.get("gl.grid66", {}) || {}, b = ls.get("gl.grid68", {}) || {}; a[settings.sheetId] = 1; b[settings.sheetId] = 1; ls.set("gl.grid66", a); ls.set("gl.grid68", b); queue.length = 0; fixSessCols(); return queue.map(q => JSON.stringify(q.data)); })()`);   // read in the same step: the app sends a waiting write at once, and the queue was already empty on a busy runner (Deploy of #480)
    const sent = () => h.writes.slice(w0).filter(moved); for (let k = 0; k < 30 && !sent().length; k++) await h.page.waitForTimeout(200);
    await h.page.waitForTimeout(400);   // a second part would follow the first
    check("the moved cells and the done flag go to the sheet in one write", one.filter(moved).length === 1 && one.filter(moved).every(whole) && sent().length === 1 && whole(sent()[0]), { queued: one.map(x => x.slice(0, 120)), sent: sent().map(x => x.slice(0, 120)) });
    const mv = await h.ev(`["D2", "D3"].map(d => ({ d, end: lastSetOf(1, d), mins: sessMinOf(1, d) }))`);
    check("old session times move to their own day: Fri 18:40 52 min, Mon 19:45 61 min", mv[0].end === "18:40" && mv[0].mins === "52" && mv[1].end === "19:45" && mv[1].mins === "61", mv);
    check("Thu's row no longer holds Fri's session time", await h.ev(`String(D.daily[5][colIdx("BO")] || "") === ""`));
    // a second phone whose flag did not arrive runs the move again: nothing moves a second time (verifier, 22 Dec 01:58)
    await h.ev(`(() => { delete settings.sessColFix; fixSessCols(); return 1; })()`);
    const mv2 = await h.ev(`["D2", "D3"].map(d => ({ d, end: lastSetOf(1, d), mins: sessMinOf(1, d) }))`);
    check("a second run moves nothing: Fri 18:40 52 min, Mon 19:45 61 min", JSON.stringify(mv2) === JSON.stringify(mv), mv2);
    check("no page errors (6)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); }
  // 7. A value typed on Today is still waiting to save when a sync brings a new Week 1 start. It saves to the row that was
  //    on screen. Before the flush, the reset to today sent it to today's row, or to row 0 while no day was picked.
  { const h = await open({ now: "2026-12-22T08:00:00" });
    const r = await h.ev(`(() => { tDay = 10; queueCell("C", "80"); const t = D.targets.find(v => String(v[0] || "").startsWith("Week 1 start")); t[1] = "2026-12-21"; digest();
      return { row: String((D.daily[10] || [])[colIdx("C")] ?? ""), left: Object.keys(pending).length, tDay, q: JSON.stringify(queue) }; })()`);
    const w = r.q.match(/Daily!C\d+/g) || []; delete r.q;
    check("a waiting Today value saves to the row on screen when Week 1 start changes", r.row === "80" && !r.left && r.tDay === null, r);
    check("the sheet write goes to that row", w.includes("Daily!C" + (await h.ev("D0 + 10"))), w);
    await h.browser.close(); }
})();
