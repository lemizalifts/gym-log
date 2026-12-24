/* PC hunt (22 Dec): bugs found on a PC browser at 1280-2560 px with a mouse, window resizing, Ctrl+/- zoom and Back/Forward.
   1 resizing or zooming across the PC gate (1100 px) kept typed, unsaved sets, form boxes and the cursor (T28, C32)
   2 a right-click held on a "Hold to ..." button does nothing; only the main button holds
   3 Back while a sheet is open closes the sheet on the next page
   4 a long side bar list (Me at 1280 x 720) keeps the main links full height and scrolls instead
   5 the PC "new bests" line says Click, not Tap
   6 PC setup at 1100-1280 px: the birth date boxes are full width and show the whole year (the year box showed "19")
   7 PC setup in a 1366 x 650 browser window (a laptop with its toolbars): the mouse wheel scrolls the setup, so Continue can be reached */
const { open, check } = require("../lib");
const wait = ms => new Promise(r => setTimeout(r, ms));
const mut = D => { D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3) { while (r.length < 47) r.push(""); r[7] = "50"; [[10, 2], [9, 1], [8, 1]].forEach(([a, b], k) => { r[8 + 2 * k] = String(a); r[9 + 2 * k] = String(b); r[29 + k] = "50"; }); } }); };
const base = { now: "2027-01-06T09:00:00", token: true, mut };
(async () => {
  // 1a Train: reps and RIR typed in a set, then the window goes below 1100 px (Ctrl + zoom) and back
  let h = await open(Object.assign({ vp: [1440, 900], hash: "#train" }, base));
  const i = await h.ev("rows.indexOf(dayRows(week, day)[0])"), sel = `.card[data-i="${i}"] .set[data-k="0"]`;
  await h.page.click(`${sel} [data-a=reps]`); await h.page.keyboard.type("7");
  await h.page.evaluate(s => document.querySelector(s + ' .rir button[data-v="2"]').click(), sel);
  await h.page.click(`${sel} [data-a=reps]`);
  await h.page.evaluate(i => { const l = document.querySelector(`.card[data-i="${i}"] [data-a=load]`); l.value = "82.5"; l.dispatchEvent(new Event("input", { bubbles: true })); }, i);
  await h.page.click(`${sel} [data-a=reps]`);
  const typed = () => h.page.evaluate(s => ({ load: document.querySelector(s).closest(".card").querySelector("[data-a=load]")?.value, reps: document.querySelector(s + " [data-a=reps]")?.value, rir: document.querySelector(s + " .rir .on")?.dataset.v, focus: document.activeElement?.dataset?.a }), sel);
  await h.page.setViewportSize({ width: 1024, height: 700 }); await wait(500);
  const mid = await typed();
  await h.page.setViewportSize({ width: 1440, height: 900 }); await wait(500);
  const back = await typed();
  check("1 Train: typed load, reps and RIR stay through a resize below the PC gate", mid.load === "82.5" && mid.reps === "7" && mid.rir === "2", mid);
  check("1 Train: and back on the PC layout, with the cursor still in the box", back.load === "82.5" && back.reps === "7" && back.rir === "2" && back.focus === "reps", back);
  check("1 Train: nothing was saved by the resize", h.writes.length === 0, h.writes.length);
  await h.browser.close();
  // 1b Cardio quick log: minutes and detail typed, then a resize
  h = await open(Object.assign({ vp: [1440, 900], hash: "#plan/cardio" }, base)); await wait(300);
  await h.page.click("#cdMin"); await h.page.keyboard.type("30");
  await h.page.setViewportSize({ width: 960, height: 1040 }); await wait(500); await h.page.setViewportSize({ width: 1440, height: 900 }); await wait(500);
  const cd = await h.page.evaluate(() => ({ min: document.getElementById("cdMin")?.value, focus: document.activeElement?.id }));
  check("1 Cardio: typed minutes and the cursor stay through a resize", cd.min === "30" && cd.focus === "cdMin", cd);
  // 2 a right-click held on a hold button
  await h.page.evaluate(() => { const b = document.createElement("button"); b.dataset.hold = "1"; b.textContent = "Hold to remove"; b.style.cssText = "position:fixed;left:600px;top:400px;width:200px;height:50px;z-index:99"; b.addEventListener("click", () => window.__fired = (window.__fired || 0) + 1); document.body.append(b); });
  await h.page.mouse.move(700, 425); await h.page.mouse.down({ button: "right" }); await wait(1300); await h.page.mouse.up({ button: "right" });
  check("2 a right-click held on a hold button does nothing", !(await h.page.evaluate(() => window.__fired)));
  await h.page.mouse.down(); await wait(1300); await h.page.mouse.up();
  check("2 the main mouse button held still works", (await h.page.evaluate(() => window.__fired)) === 1);
  await h.browser.close();
  // 3 Back with Session tools open
  h = await open(Object.assign({ vp: [1440, 900], hash: "#progress" }, base));
  await h.page.evaluate(() => location.hash = "#train"); await wait(500);
  await h.page.evaluate(() => document.querySelector('.top [data-act="tools"]').click()); await h.page.waitForSelector("#tools.on", { timeout: 8000 }).catch(() => {});
  const was = await h.page.evaluate(() => document.querySelector("#tools.on") != null);
  await h.page.goBack(); await wait(500);
  const now = await h.page.evaluate(() => ({ hash: location.hash, open: [...document.querySelectorAll("body > .sheet.on")].map(e => e.id) }));
  check("3 Back from Train with Session tools open closes the sheet", was && now.hash === "#progress" && !now.open.length, now);
  // 3b a sheet with a typed, unsaved box stays open (a tape reading typed, then Back): nothing typed is lost
  await h.ev('location.hash = "#progress"; openTape()'); await wait(600);
  await h.page.evaluate(() => { const t = document.querySelector("#tapesheet .tape input"); t.value = "83.5"; t.dispatchEvent(new Event("input", { bubbles: true })); });
  await h.page.evaluate(() => location.hash = "#today"); await wait(600);
  const tp = await h.page.evaluate(() => ({ open: !!document.querySelector("#tapesheet.on"), typed: [...document.querySelectorAll("#tapesheet .tape input")].some(i => i.value === "83.5") }));
  check("3 a tape reading typed, then Back: the sheet stays open with the reading", tp.open && tp.typed, tp);
  await h.browser.close();
  // 4 + 5 side bar at 1280 x 720 on Me; PC new-bests line
  h = await open(Object.assign({ vp: [1280, 720], hash: "#me" }, base)); await wait(500);
  const sb = await h.page.evaluate(() => ({ nav: [...document.querySelectorAll("#side a.nv")].map(a => Math.round(a.getBoundingClientRect().height)), scroll: document.getElementById("side").scrollHeight > document.getElementById("side").clientHeight }));
  check("4 Me at 1280 x 720: side bar links keep 48 px and the bar scrolls", sb.nav.every(n => n >= 46) && sb.scroll, sb);

  check("no page errors", !h.errs.length, h.errs);
  await h.browser.close();
  h = await open(Object.assign({}, require("../friends").PROFILES[0].opt, { vp: [1440, 900], hash: "#today" })); await wait(500);   // owner: 3 weeks with rising loads, so new bests
  const nb = await h.page.evaluate(() => [...document.querySelectorAll("#view *")].map(e => e.childElementCount ? "" : e.textContent).filter(t => /to view them/.test(t)));
  check("5 PC Today: the new bests line says Click", nb.length > 0 && nb.every(t => /^Click/.test(t)), nb);
  check("no page errors", !h.errs.length, h.errs);
  await h.browser.close();
  // 6 PC setup, page 1, at 1100 and 1280 px: each birth date box is 92 px and holds its value
  for (const vp of [[1100, 700], [1280, 720]]) {
    h = await open(Object.assign({}, require("../friends").PROFILES.find(p => p.name === "new-friend").opt, { vp, hash: "#today" })); await wait(900);
    await h.page.evaluate(() => [...document.querySelectorAll("#onboard button")].find(b => /let's go/i.test(b.textContent))?.click()); await wait(900);
    const bx = await h.page.evaluate(() => [...document.querySelectorAll('#onboard [data-tn="bd"], #onboard [data-tn="bm"], #onboard [data-tn="by"]')].map(i => ({ w: Math.round(i.getBoundingClientRect().width), top: Math.round(i.getBoundingClientRect().top) })));
    check(`6 PC setup at ${vp[0]} px: day, month and year boxes 92 px wide on one row`, bx.length === 3 && bx.every(b => b.w >= 90) && new Set(bx.map(b => b.top)).size === 1, bx);
    // the standards field shows for nonbinary: the row must still hold all three boxes (CI review)
    await h.page.click('#onboard [data-pk=gender][data-v=nonbinary]').catch(() => {}); await wait(300);
    const nb = await h.page.evaluate(() => [...document.querySelectorAll('#onboard [data-tn="bd"], #onboard [data-tn="bm"], #onboard [data-tn="by"]')].map(i => ({ w: Math.round(i.getBoundingClientRect().width), top: Math.round(i.getBoundingClientRect().top) })));
    check(`6 PC setup at ${vp[0]} px, nonbinary: birth date boxes still 92 px on one row`, nb.length === 3 && nb.every(b => b.w >= 90) && new Set(nb.map(b => b.top)).size === 1, nb);
    await h.browser.close();
  }
  // 7 PC setup in a 1366 x 650 window, page 3 (goals) is taller than the window: the wheel brings Continue into view
  h = await open({ ls: { "gl.onboarded": false }, vp: [1366, 650] }); await h.page.waitForSelector("#onboard.obpc .op-rail").catch(() => {});
  const nx = async () => { await h.page.evaluate(() => document.querySelector("#onboard .op-page:not(.leaving) #obpGo").click()); await wait(600); };
  await nx(); await h.page.fill("#obpName", "Sam"); await h.page.click('[data-pk=gender][data-v=male]'); await nx(); await h.page.click("[data-pk=act][data-v=desk]"); await nx();
  await h.page.mouse.move(683, 300); for (let k = 0; k < 6; k++) { await h.page.mouse.wheel(0, 400); await wait(60); } await wait(400);
  const gb = await h.page.evaluate(() => { const b = document.querySelector("#onboard .op-page:not(.leaving) #obpGo").getBoundingClientRect(); return { kick: document.querySelector("#onboard .op-page:not(.leaving) .op-kick")?.textContent, top: Math.round(b.top), bottom: Math.round(b.bottom), vh: innerHeight }; });
  check("7 PC setup at 1366 x 650: the wheel brings Continue on page 3 into view", /Step 3/.test(gb.kick) && gb.top >= 0 && gb.bottom <= gb.vh, gb);
  await h.browser.close();
  // 8 a 1024 x 640 window shows the phone layout: no block runs wider than the 640 px cards (decks scroll sideways on purpose)
  h = await open({ vp: [1024, 640], hash: "#train" }); await wait(900);
  const wide = [];
  for (const r of ["train", "progress", "progress/strength", "plan/program"]) {
    await h.page.evaluate(r => { location.hash = "#" + r; }, r); await wait(900);
    wide.push(...(await h.page.evaluate(r => [...document.querySelectorAll("#view>*")].filter(e => e.offsetWidth > (document.querySelector("#view .card:not(#exTab)")?.offsetWidth || 640) + 2 && !/deck|dkpick|tline/.test(e.className)).map(e => r + " " + (e.id || e.className) + " " + e.offsetWidth), r)));
  }
  check("8 a 1024 px window: Train, Progress and Program blocks are no wider than the cards", !wide.length, wide);
  check("no page errors", !h.errs.length, h.errs);
  await h.browser.close();
})();
