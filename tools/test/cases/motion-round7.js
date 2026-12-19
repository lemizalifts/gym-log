/* Round 7 YES items (Kyle 19 Dec). RW94: the first saved set starts a session clock in the Train header. RW95: train
   with a guest, whose reps stay on this phone. RW97: setup Find lists saved gyms nearest first after grey rows.
   RW98: Body weight and Sleep and HRV lines say their name at their end. RW99: the weigh-in band grows, then the average draws. */
const { open, check, logSet } = require("../lib.js");
const body = D => D.daily.forEach((r, i) => { if (i < 27) { while (r.length < 60) r.push(""); r[8] = (84.2 - i * 0.08 + (i % 3) * 0.2).toFixed(1); r[9] = (84.2 - i * 0.08).toFixed(2); r[20] = String(50 + (i % 5) * 3); r[28] = (6 + (i % 4) * 0.5) + ""; } });
const noX = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const today = 'week = planFor(today0()).week; day = planFor(today0()).code; curEx = 0; render(); rows.indexOf(dayRows(week, day)[0])';
(async () => {
  /* RW94 */
  let h = await open({ now: "2026-12-21T12:00:00", hash: "#train" });
  let i = +(await h.ev(today)); await h.page.waitForTimeout(300);
  check("RW94 no clock before the first saved set", await h.page.evaluate(() => !document.querySelector("#top .mo-clk")));
  await logSet(h, i, 0, 8, 2, 60); await h.page.waitForTimeout(60);
  const fly = await h.page.evaluate(() => ({ g: !!document.querySelector(".mo-clkg"), hid: !!document.querySelector("#top .mo-clk.hide") }));
  check("RW94 the Save button flies into the header while the clock waits hidden", fly.g && fly.hid, fly);
  await h.page.waitForTimeout(900);
  const c = await h.page.evaluate(() => { const e = document.querySelector("#top .tbtns .mo-clk"); return e && { t: e.textContent, an: getComputedStyle(e.querySelector("i")).animationName, dur: getComputedStyle(e.querySelector("i")).animationDuration, hid: e.classList.contains("hide"), ghost: !!document.querySelector(".mo-clkg") }; });
  check("RW94 the clock sits in the Train header with a dot that breathes once a second", c && !c.hid && !c.ghost && c.an === "mo-clkb" && c.dur === "1s" && /^0:0\d$/.test(c.t), c);
  await h.page.clock.fastForward("01:05"); await h.page.waitForTimeout(1100);
  const t1 = await h.page.evaluate(() => document.querySelector("#top .mo-clk b").textContent);
  check("RW94 the clock runs from the first saved set", /^1:0[6-8]$/.test(t1), t1);
  await h.page.reload(); await h.page.waitForTimeout(500); await h.ev(today); await h.page.waitForTimeout(1200);
  const t2 = await h.page.evaluate(() => (document.querySelector("#top .mo-clk b") || {}).textContent);
  check("RW94 the clock survives a reload (start from gl.sess)", /^1:\d\d$/.test(t2 || ""), t2);
  await h.page.setViewportSize({ width: 320, height: 700 }); await h.page.waitForTimeout(300);
  check("RW94 320 wide: nothing overflows sideways", await noX(h.page));
  await h.page.screenshot({ path: "/tmp/r7-rw94-320.png" });
  await h.page.setViewportSize({ width: 390, height: 844 });
  await h.ev('const f = ls.get("gl.fin", {}); f[sessKey()] = 1; ls.set("gl.fin", f); render()'); await h.page.waitForTimeout(300);
  check("RW94 the clock stops and goes when the session is done", await h.page.evaluate(() => !document.querySelector("#top .mo-clk")));
  check("RW94 no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // PC
  h = await open({ now: "2026-12-21T12:00:00", hash: "#train", vp: [1440, 900] });
  i = +(await h.ev(today)); await h.page.waitForTimeout(300); await logSet(h, i, 0, 8, 2, 60); await h.page.waitForTimeout(1200);
  const pc = await h.page.evaluate(() => { const e = document.querySelector("#top .mo-clk"), r = e && e.getBoundingClientRect(); return { dsk: document.documentElement.classList.contains("dsk"), on: !!e && r.width > 30 && r.right <= innerWidth }; });
  check("RW94 PC: the clock shows in the Train header", pc.dsk && pc.on, pc);
  await h.page.screenshot({ path: "/tmp/r7-rw94-pc.png" });
  check("RW94 PC no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  /* RW95 */
  h = await open({ now: "2026-12-21T12:00:00", hash: "#train" });
  await h.ev(today); await h.page.waitForTimeout(300);
  let dlg = 0; h.page.on("dialog", d => { dlg++; d.dismiss(); });
  await h.page.click("#top .mo-gstadd"); await h.page.waitForTimeout(150);
  check("RW95 + Guest opens a small name field, not prompt()", dlg === 0 && await h.page.evaluate(() => !!document.querySelector("#top .mo-gstq #moGstName")));
  await h.page.fill("#moGstName", "Jamie"); await h.page.click('#top [data-mog="add"]'); await h.page.waitForTimeout(700);
  const g = await h.page.evaluate(() => ({ ini: (document.querySelector("#top .tbtns .mo-gstini") || {}).textContent, head: (document.querySelector("#view .card .sh .mo-gstc") || {}).textContent,
    rows: document.querySelectorAll("#view .card[data-i] .set").length, cells: document.querySelectorAll("#view .card[data-i] .set .mo-gstc input").length, note: (document.querySelector("#view .mo-gstn") || {}).textContent }));
  check("RW95 the guest's initial joins yours and each set row gets a guest reps column", g.ini === "J" && g.head === "Jamie" && g.rows > 0 && g.cells === g.rows, g);
  check("RW95 the screen says the guest's sets stay on this phone and never go to the sheet", /only on this phone .*never written to your sheet/.test(g.note || ""), g.note);
  const w0 = h.writes.length;
  await h.page.fill("#view .card[data-i] .set .mo-gstc input", "10"); await h.page.waitForTimeout(800);
  const st = JSON.parse(await h.ev('JSON.stringify(ls.get("gl.guest"))'));
  check("RW95 guest reps are kept on the phone for today", st && st.day === "2026-12-21" && Object.values(st.r).includes("10"), st);
  check("RW95 guest reps are not written to the sheet", h.writes.length === w0 && !h.writes.some(w => /Jamie/.test(w)));
  await h.page.setViewportSize({ width: 320, height: 700 }); await h.page.waitForTimeout(300);
  check("RW95 320 wide: the set rows with the guest column do not overflow", await noX(h.page) && await h.page.evaluate(() => [...document.querySelectorAll("#view .set")].every(s => s.scrollWidth <= s.clientWidth + 1)));
  await h.page.evaluate(() => { const s = document.querySelector("#view .card[data-i] .set"); scrollBy(0, s.getBoundingClientRect().top - 300); }); await h.page.waitForTimeout(200);
  await h.page.screenshot({ path: "/tmp/r7-rw95-320.png" });
  await h.page.setViewportSize({ width: 390, height: 844 });
  await h.page.reload(); await h.page.waitForTimeout(500); await h.ev(today); await h.page.waitForTimeout(300);
  check("RW95 guest mode and the reps survive a reload", await h.page.evaluate(() => (document.querySelector("#view .set .mo-gstc input") || {}).value === "10"));
  await h.page.click("#top .mo-gstini"); await h.page.waitForTimeout(150);
  check("RW95 tapping the initial asks to confirm first", await h.page.evaluate(() => !!document.querySelector('#top [data-mog="endok"]') && !!document.querySelector("#view .mo-gstc")));
  await h.page.click('#top [data-mog="endok"]'); await h.page.waitForTimeout(300);
  check("RW95 ending guest mode removes the column and the phone copy", await h.page.evaluate(() => !document.querySelector(".mo-gstc,.mo-gstini") && !!document.querySelector("#top .mo-gstadd")) && await h.ev('ls.get("gl.guest", null) === null'));
  check("RW95 no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  /* RW97 */
  h = await open({ now: "2026-12-21T12:00:00", hash: "#today", settings: { gyms: [{ id: "ga", name: "Far Gym", pts: [{ lat: 51.53, lon: -0.1 }], has: {}, swaps: {} }, { id: "gb", name: "Near Gym", pts: [{ lat: 51.5011, lon: -0.1 }], has: {}, swaps: {} }, { id: "gc", name: "Mid Gym", pts: [{ lat: 51.51, lon: -0.1 }], has: {}, swaps: {} }], gymMain: "ga" } });
  // the test origin is not https, so the phone's location is stubbed: it answers after 400 ms
  await h.page.evaluate(() => { navigator.geolocation.getCurrentPosition = ok => setTimeout(() => ok({ coords: { latitude: 51.5, longitude: -0.1 } }), 400); });
  await h.ev('showOnboarding(); ob.name = "Kyle"; ob.step = OB.indexOf("gym"); obShow(); 1'); await h.page.waitForTimeout(800);
  const sk = await h.page.evaluate(() => { document.querySelector('#onboard [data-ob="gymfind"]').click(); return document.querySelectorAll("#onboard .mo-gyl .mo-gyls").length; });
  check("RW97 grey placeholder rows show while the phone looks", sk === 3, sk);
  await h.page.waitForTimeout(550);
  const an = await h.page.evaluate(() => [...document.querySelectorAll("#onboard .mo-gyl .obopt")].map(r => r.getAnimations().map(a => a.effect.getTiming().delay)[0]));
  await h.page.waitForTimeout(900);
  const gl = await h.page.evaluate(() => ({ n: [...document.querySelectorAll("#onboard .mo-gyl .obopt span")].map(s => s.firstChild.textContent), on: (document.querySelector("#onboard .mo-gyl .obopt.on span") || {}).firstChild?.textContent, v: document.getElementById("obGym").value, sk: document.querySelectorAll(".mo-gyls").length }));
  check("RW97 the gyms fill in nearest first and the nearest is picked", gl.n.join() === "Near Gym,Mid Gym,Far Gym" && gl.on === "Near Gym" && gl.v === "Near Gym" && !gl.sk, gl);
  check("RW97 the rows come in one by one", an.length === 3 && an[0] < an[1] && an[1] < an[2], an);
  await h.page.screenshot({ path: "/tmp/r7-rw97.png" });
  await h.page.evaluate(() => document.querySelectorAll("#onboard .mo-gyl .obopt")[1].click()); await h.page.waitForTimeout(100);
  check("RW97 tapping another row picks that gym", await h.page.evaluate(() => document.getElementById("obGym").value === "Mid Gym") && await h.ev('ob.gym === "Mid Gym"'));
  check("RW97 no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  /* RW98 + RW99 */
  h = await open({ now: "2027-01-06T09:00:00", hash: "#progress/body", mut: body, settings: { source: "Whoop" } });
  await h.page.waitForTimeout(300);
  const bw = await h.page.evaluate(() => { const s = document.querySelector('svg.chart[aria-label="Body weight chart"]'), sec = s.closest("section");
    return { lab: [...s.querySelectorAll(".mo-endl")].map(t => t.textContent), band: !!s.querySelector(".mo-wband"), bandA: s.querySelector(".mo-wband").getAnimations().length, hint: sec.querySelector(".hint").textContent,
      sl: [...document.querySelectorAll('svg.chart[aria-label="Sleep against HRV"] .mo-endl')].map(t => t.textContent), slh: document.querySelector('svg.chart[aria-label="Sleep against HRV"]')?.closest("section").textContent || "",
      over: [...s.querySelectorAll(".mo-endl")].every(t => { const b = t.getBBox(); return b.x >= 0 && b.x + b.width <= s.viewBox.baseVal.width + 1; }),
      hit: (([a, b]) => !b || a.x + a.width < b.x || b.x + b.width < a.x || a.y + a.height < b.y || b.y + b.height < a.y)([...s.querySelectorAll(".mo-endl")].map(t => t.getBBox())) }; });
  check("RW98 Body weight: 7-day avg rides at its line end", bw.lab.includes("7-day avg"), bw.lab);
  check("RW98 Body weight: the key no longer names the red line", !/Red line/.test(bw.hint), bw.hint);
  check("RW98 end labels stay inside the chart and do not sit on each other", bw.over && bw.hit);
  check("RW98 Sleep and HRV: Trend at the line end, no Red line key", bw.sl.join() === "Trend" && !/Red line = the trend/.test(bw.slh), bw.sl);
  check("RW99 the weigh-in band is drawn and animates on the first draw", bw.band && bw.bandA === 1, bw);
  await h.page.evaluate(() => { document.querySelector('svg.chart[aria-label="Body weight chart"]').scrollIntoView({ block: "center" }); }); await h.page.waitForTimeout(2300);
  await h.page.screenshot({ path: "/tmp/r7-rw98-99.png" });
  await h.ev('location.hash = "#today"'); await h.page.waitForTimeout(300); await h.ev('location.hash = "#progress/body"'); await h.page.waitForTimeout(300);
  check("RW99 the band does not play again for the same chart", await h.page.evaluate(() => document.querySelector('svg.chart .mo-wband').getAnimations().length === 0));
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(400);
  await h.page.evaluate(() => { document.querySelector('svg.chart[aria-label="Body weight chart"]')?.scrollIntoView({ block: "center" }); }); await h.page.waitForTimeout(300);
  await h.page.screenshot({ path: "/tmp/r7-rw98-pc.png" });
  check("RW98/99 no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // gates: no wearable -> no sleep chart; teen calm mode -> no weight chart, so no band
  h = await open({ now: "2027-01-06T09:00:00", hash: "#progress/body", mut: body, settings: { source: "None", calm: true } });
  await h.page.waitForTimeout(300);
  check("RW98 no wearable: no Sleep and HRV chart; calm mode: no Body weight chart and no band", await h.page.evaluate(() => !document.querySelector('svg.chart[aria-label="Sleep against HRV"]') && !document.querySelector('svg.chart[aria-label="Body weight chart"]') && !document.querySelector(".mo-wband")));
  check("RW98 gates no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // reduced motion: end state, no motion
  h = await open({ now: "2027-01-06T09:00:00", hash: "#progress/body", mut: body, settings: { motion: "less" } });
  await h.page.waitForTimeout(300);
  check("reduced motion: band and labels show with no animation", await h.page.evaluate(() => { const s = document.querySelector('svg.chart[aria-label="Body weight chart"]'); return !!s.querySelector(".mo-wband") && s.getAnimations({ subtree: true }).length === 0; }));
  await h.browser.close();
})();
