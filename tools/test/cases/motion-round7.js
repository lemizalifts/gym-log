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
  const c = await h.page.evaluate(() => { const e = document.querySelector("#top .mo-clk"); return e && { t: e.textContent, an: getComputedStyle(e.querySelector("i")).animationName, dur: getComputedStyle(e.querySelector("i")).animationDuration, hid: e.classList.contains("hide"), ghost: !!document.querySelector(".mo-clkg") }; });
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
  await h.page.click("#top [data-act=tools]"); await h.page.waitForTimeout(400);   // Kyle 21 Dec 17:27 (Train top A): + Guest is in Tools on a phone
  await h.page.click("#tools .mo-gstadd"); await h.page.waitForTimeout(150);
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
  check("RW95 ending guest mode removes the column and the phone copy", await h.page.evaluate(() => !document.querySelector(".mo-gstc,.mo-gstini")) && await h.ev('ls.get("gl.guest", null) === null && moGstBtn() !== ""'));   // Train top A: + Guest is offered again in Tools
  check("RW95 no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  /* RW97 */
  h = await open({ now: "2026-12-21T12:00:00", hash: "#today", settings: { gyms: [{ id: "ga", name: "Far Gym", pts: [{ lat: 51.53, lon: -0.1 }], has: {}, swaps: {} }, { id: "gb", name: "Near Gym", pts: [{ lat: 51.5011, lon: -0.1 }], has: {}, swaps: {} }, { id: "gc", name: "Mid Gym", pts: [{ lat: 51.51, lon: -0.1 }], has: {}, swaps: {} }], gymMain: "ga" } });
  // the animation of each row is kept when it starts: a slow machine looks after the first row's 260 ms, when that animation is gone
  await h.page.evaluate(() => { const real = Element.prototype.animate; window.rowDelays = []; Element.prototype.animate = function (k, t) { const r = real.call(this, k, t); if (this.matches("#onboard .mo-gyl .obopt")) window.rowDelays.push(r); return r; }; });
  // the test origin is not https, so the phone's location is stubbed: it answers after 400 ms
  await h.page.evaluate(() => { navigator.geolocation.getCurrentPosition = ok => setTimeout(() => ok({ coords: { latitude: 51.5, longitude: -0.1 } }), 400); });
  await h.ob('obApi.showOnboarding(); ob.name = "Kyle"; ob.step = OB.indexOf("gym"); obShow(); 1'); await h.page.waitForTimeout(800);
  const sk = await h.page.evaluate(() => { document.querySelector('#onboard [data-ob="gymfind"]').click(); return document.querySelectorAll("#onboard .mo-gyl .mo-gyls").length; });
  check("RW97 grey placeholder rows show while the phone looks", sk === 3, sk);
  await h.page.waitForTimeout(550);
  const an = await h.page.evaluate(() => window.rowDelays.filter(a => a.playState !== "idle" && a.effect.target.isConnected && a.effect.getTiming().duration >= 200).map(a => a.effect.getTiming().delay));
  await h.page.waitForTimeout(900);
  const gl = await h.page.evaluate(() => ({ n: [...document.querySelectorAll("#onboard .mo-gyl .obopt span")].map(s => s.firstChild.textContent), on: (document.querySelector("#onboard .mo-gyl .obopt.on span") || {}).firstChild?.textContent, v: document.getElementById("obGym").value, sk: document.querySelectorAll(".mo-gyls").length }));
  check("RW97 the gyms fill in nearest first and the nearest is picked", gl.n.join() === "Near Gym,Mid Gym,Far Gym" && gl.on === "Near Gym" && gl.v === "Near Gym" && !gl.sk, gl);
  check("RW97 the rows come in one by one", an.length === 3 && an[0] < an[1] && an[1] < an[2], an);
  await h.page.screenshot({ path: "/tmp/r7-rw97.png" });
  await h.page.evaluate(() => document.querySelectorAll("#onboard .mo-gyl .obopt")[1].click()); await h.page.waitForTimeout(100);
  check("RW97 tapping another row picks that gym", await h.page.evaluate(() => document.getElementById("obGym").value === "Mid Gym") && await h.ev('ob.gym === "Mid Gym"'));
  check("RW97 no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  /* RW98 + RW99 */
  h = await open({ now: "2027-01-06T09:00:00", hash: "#progress/body", mut: body, settings: { source: "Whoop" },
    /* the band animation lasts 0.9 s, so on a slow machine it can be over before the test looks (Deploy of PR 574): keep each start from the page load; it counts if it is on the band that shows, takes time and was not cancelled */
    route: p => p.addInitScript(() => { window.__band = []; const an = Element.prototype.animate; Element.prototype.animate = function (...a) { const r = an.apply(this, a); if (this.matches("svg.chart .mo-wband")) window.__band.push(r); return r; }; }) });
  await h.page.waitForFunction(() => window.__band.length > 0, null, { timeout: 8000 }).catch(() => {});
  const bw = await h.page.evaluate(() => { const s = document.querySelector('svg.chart[aria-label="Body weight chart"]'), sec = s.closest("section");
    return { lab: [...s.querySelectorAll(".mo-endl")].map(t => t.textContent), band: !!s.querySelector(".mo-wband"), bandA: window.__band.filter(a => a.playState !== "idle" && a.effect.target === s.querySelector(".mo-wband") && a.effect.getComputedTiming().activeDuration >= 300).length, hint: sec.querySelector(".hint").textContent,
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

  /* review fixes (PR 252) */
  const clkT = p => p.evaluate(() => { const e = document.querySelector("#top .mo-clk"); return e ? { t: e.querySelector("b").textContent, p: e.classList.contains("paused") } : null; });
  const secs = t => t ? t.split(":").reduce((a, v) => a * 60 + +v, 0) : -1;
  // RW94 Pause: the clock stops where the session's minutes stop (stampSession / resumeSession counting), not at the last save
  h = await open({ now: "2026-12-21T12:00:00", hash: "#train" });
  i = +(await h.ev(today)); await logSet(h, i, 0, 8, 2, 60); await h.page.waitForTimeout(1200);
  await h.page.clock.fastForward("02:00"); await h.ev("pauseSession(); render(); 1"); await h.page.waitForTimeout(1100);
  const pz = await clkT(h.page); await h.page.clock.fastForward("20:00"); await h.page.waitForTimeout(1100); const pz2 = await clkT(h.page);
  check("RW94 Pause 2 min after a set: the clock stops at about 2:00 with the paused look, not back at 0:00", pz && pz.p && Math.abs(secs(pz.t) - 120) <= 3 && pz2.t === pz.t, [pz, pz2]);
  await h.ev("resumeSession(); render(); 1"); await h.page.waitForTimeout(1100); const pz3 = await clkT(h.page);
  // resumeSession keeps up to PAUSE_REST (3 min) of rest after the last set, so the clock may step on to 3:00 but never back
  check("RW94 Resume: the clock never goes back, and steps on no further than the 3 min of rest a pause keeps", pz3 && !pz3.p && secs(pz3.t) - secs(pz.t) >= 0 && secs(pz3.t) <= 183, [pz, pz3]);
  await h.page.clock.fastForward("05:00"); await h.ev("pauseSession(); render(); 1"); await h.page.waitForTimeout(1100); const p5 = await clkT(h.page);
  await h.ev("resumeSession(); render(); 1"); await h.page.waitForTimeout(1100); const p5b = await clkT(h.page);
  check("RW94 Pause after a 5 min rest: the clock keeps 3 min of it (PAUSE_REST), the same as after Resume", p5 && p5.p && secs(p5.t) - secs(pz3.t) >= 177 && secs(p5.t) - secs(pz3.t) <= 183 && secs(p5b.t) - secs(p5.t) >= 0 && secs(p5b.t) - secs(p5.t) <= 3, [pz3, p5, p5b]);
  check("RW94 Pause no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // RW94 a 70 min break without Pause: no jump back after the next save
  h = await open({ now: "2026-12-21T12:00:00", hash: "#train" });
  i = +(await h.ev(today)); await logSet(h, i, 0, 8, 2, 60); await h.page.waitForTimeout(1200);
  await h.page.clock.fastForward("01:10:00"); await h.page.waitForTimeout(1100); const g1 = await clkT(h.page);
  await logSet(h, i, 1, 8, 2, 60); await h.page.waitForTimeout(1500); const g2 = await clkT(h.page);
  check("RW94 a 70 min break counts as a pause: about 3:00 before and after the next save", g1 && g2 && Math.abs(secs(g1.t) - 180) <= 3 && secs(g2.t) - secs(g1.t) >= 0 && secs(g2.t) - secs(g1.t) <= 3, [g1, g2]);
  // the session ends without a new render: the clock goes from the header too
  await h.ev('const f = ls.get("gl.fin", {}); f[sessKey()] = 1; ls.set("gl.fin", f); 1'); await h.page.waitForTimeout(1200);
  check("RW94 the clock leaves the header when it has nothing to show, even with no new render", await h.page.evaluate(() => !document.querySelector("#top .mo-clk")));
  check("RW94 break no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // RW94 an old gl.sess entry for the same week|day (from an earlier day) does not hide today's clock
  h = await open({ now: "2026-12-21T12:00:00", hash: "#train" });
  i = +(await h.ev(today)); await h.ev('const m = ls.get("gl.sess", {}); m[sessKey()] = { start: Date.now() - 2 * 86400000, end: Date.now() - 2 * 86400000 }; ls.set("gl.sess", m); render(); 1');
  await logSet(h, i, 0, 8, 2, 60); await h.page.waitForTimeout(1500); const od = await clkT(h.page);
  check("RW94 an entry from an earlier day starts over: the clock shows from today's first set", od && secs(od.t) <= 3 && await h.ev('ls.get("gl.sess")[sessKey()].start >= today0().getTime() && !ls.get("gl.sess")[sessKey()].paused'), od);
  await h.browser.close();

  // RW95 yesterday's guest is removed; guest data never goes into the export
  h = await open({ now: "2026-12-21T12:00:00", hash: "#train", ls: { "gl.guest": { day: "2026-12-20", name: "Sam", r: { "9|0": "12" } } } });
  await h.ev(today); await h.page.waitForTimeout(300);
  check("RW95 yesterday's guest: no column, and the phone copy is removed", await h.page.evaluate(() => !document.querySelector(".mo-gstc")) && await h.ev('ls.get("gl.guest", null) === null'));
  await h.ev('ls.set("gl.guest", { day: isoDay(today0()), name: "Sam", r: { "9|0": "12" } }); 1');
  check("RW95 the export file leaves the guest out", await h.imp('!("gl.guest" in exportData().phone) && !JSON.stringify(exportData().phone).includes("Sam")'));
  // the initial is the first character, also outside the Basic Multilingual Plane
  await h.ev('ls.set("gl.guest", { day: isoDay(today0()), name: "\u{1D49C}va", r: {} }); render(); 1'); await h.page.waitForTimeout(200);
  check("RW95 the initial is a whole character", await h.page.evaluate(() => (document.querySelector("#top .mo-gstini") || {}).textContent === "\u{1D49C}"));
  check("RW95 the guest's initial and yours sit together in one group", await h.page.evaluate(() => !!document.querySelector("#top .tbtns .mo-avg > .mo-gstini + .avatar")));
  // + Guest: not in coach view, not on the Cardio training type
  await h.ev('ls.del("gl.guest"); render(); 1'); await h.page.waitForTimeout(200);
  check("RW95 + Guest is in Tools (Train top A, Kyle 21 Dec 17:27)", await h.ev('(openTools(), !!document.querySelector("#tools .mo-gstadd") && !document.querySelector("#top .mo-gstadd"))')); await h.ev('($("tools").classList.remove("on"), 1)');
  await h.ev('ls.set("gl.cview", { id: "x", name: "Lee", who: "coach", at: Date.now() }); render(); 1'); await h.page.waitForTimeout(200);
  check("RW95 no + Guest in coach view", await h.ev(`(openTools(), $("tools").classList.remove("on"), !document.querySelector(".mo-gstadd"))`));
  await h.ev('ls.del("gl.cview"); settings.trMode = "cardio"; render(); 1'); await h.page.waitForTimeout(200);
  check("RW95 no + Guest on the Cardio training type", await h.ev(`(openTools(), $("tools").classList.remove("on"), !document.querySelector(".mo-gstadd"))`));
  check("RW95 gates no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // RW95 a phone: the guest's reps go under the set row, so the set row keeps main's sizes (RIR buttons 18 px at 320)
  for (const w of [320, 390]) {
    h = await open({ now: "2026-12-21T12:00:00", hash: "#train", vp: [w, 760], ls: { "gl.guest": { day: "2026-12-21", name: "Jamie", r: {} } } });
    await h.ev(today); await h.page.waitForTimeout(300);
    const sr = await h.page.evaluate(() => { const s = document.querySelector("#view .card[data-i] .set"), R = e => e.getBoundingClientRect(), bs = [...s.querySelectorAll(".rir button")].map(R), g = R(s.querySelector(".mo-gstc input")), rp = R(s.querySelector(".repw")), sv = R(s.querySelector(".save"));
      const hit = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      return { min: Math.min(...bs.map(b => b.width)), str: !!s.querySelector(".rir .str"), olap: bs.some((a, k) => bs.some((b, j) => j !== k && hit(a, b))) || bs.some(b => hit(b, g)) || hit(sv, g),
        under: g.top >= Math.max(...bs.map(b => b.bottom)) - 0.5 && Math.abs(g.left - rp.left) < 2, fit: s.scrollWidth <= s.clientWidth + 1 }; });
    check(`RW95 ${w} wide with a guest: RIR buttons at least 18 px, no overlap, guest reps under the set row`, sr.min >= 18 && !sr.olap && sr.under && sr.fit, sr);
    if (w === 320) { await h.page.evaluate(() => { const s = document.querySelector("#view .card[data-i] .set"); scrollBy(0, s.getBoundingClientRect().top - 300); }); await h.page.waitForTimeout(200); await h.page.screenshot({ path: "/tmp/r7-rw95-set-320.png", clip: { x: 0, y: 160, width: 320, height: 420 } }); }
    check(`RW95 ${w} set row no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // RW94 + RW95 the Train header: no more than main + 10 px at 390 and + 40 px at 320 (main = the same header without + Guest, the clock and the guest initial)
  for (const [w, lim] of [[390, 10], [320, 40]]) {
    h = await open({ now: "2026-12-21T12:00:00", hash: "#train", vp: [w, 800] });
    i = +(await h.ev(today)); await h.page.waitForTimeout(300);
    const dh = () => h.page.evaluate(() => { const t = document.getElementById("top"), H = () => t.getBoundingClientRect().height, a = H(), keep = [];
      t.querySelectorAll(".mo-gstadd,.mo-clk").forEach(e => { keep.push([e, e.parentElement, e.nextSibling]); e.remove(); });
      const g = t.querySelector(".mo-avg"); let gi = null; if (g) { gi = g.querySelector(".mo-gstini"); gi.remove(); g.style.display = "contents"; }
      const b = H(); keep.reverse().forEach(([e, p, n]) => p.insertBefore(e, n)); if (g) { g.prepend(gi); g.style.display = ""; } return Math.round(a - b); });
    const d0 = await dh(); await h.page.screenshot({ path: `/tmp/r7-hdr-${w}-a.png`, clip: { x: 0, y: 0, width: w, height: 240 } });
    await logSet(h, i, 0, 8, 2, 60); await h.page.waitForTimeout(1200); await h.page.evaluate(() => scrollTo(0, 0)); const d1 = await dh();
    await h.page.screenshot({ path: `/tmp/r7-hdr-${w}-b.png`, clip: { x: 0, y: 0, width: w, height: 240 } });
    await h.ev('ls.set("gl.guest", { day: isoDay(today0()), name: "Jamie", r: {} }); render(); 1'); await h.page.waitForTimeout(300); await h.page.evaluate(() => scrollTo(0, 0)); const d2 = await dh();
    await h.page.screenshot({ path: `/tmp/r7-hdr-${w}-c.png`, clip: { x: 0, y: 0, width: w, height: 240 } });
    check(`RW94/95 ${w} wide: the Train header grows by ${lim} px at most (before the first save, after it, with a guest)`, [d0, d1, d2].every(d => d <= lim), [d0, d1, d2]);
    check(`RW94/95 ${w} wide: nothing overflows sideways`, await noX(h.page));
    check(`RW94/95 ${w} header no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }

  // RW97 a typed name is kept, a far saved gym gets no new point, a near one is picked when the box is empty
  const obDone = 'Object.assign(ob, { name: "Kyle", gender: "male", age: 30, goals: ["muscle"], exp: "new", wdays: [1, 3, 5], mins: 60, act: "light", hu: "cm", wu: "kg", start: "2026-12-21", split: "own", wear: "None" }); obFinish().then(() => 1)';
  const gymAt = async (lat, typed, pick) => {
    const hh = await open({ now: "2026-12-21T12:00:00", hash: "#today", settings: { gyms: [{ id: "ga", name: "Home Gym", pts: [{ lat: 51.5, lon: -0.1 }], has: {}, swaps: {} }], gymMain: "ga" } });
    await hh.page.evaluate(lat => { navigator.geolocation.getCurrentPosition = ok => setTimeout(() => ok({ coords: { latitude: lat, longitude: -0.1 } }), 300); }, lat);
    await hh.ob('obApi.showOnboarding(); ob.name = "Kyle"; ob.step = OB.indexOf("gym"); obShow(); 1'); await hh.page.waitForTimeout(800);
    if (typed) await hh.page.fill("#obGym", typed);
    await hh.page.evaluate(() => { const b = document.querySelector('#onboard [data-ob="gymfind"]'); b.click(); b.click(); });   // a second tap while busy is ignored
    const busy = await hh.page.evaluate(() => ({ say: document.querySelector("#onboard .obrow span").textContent, rows: document.querySelectorAll("#onboard .mo-gyls").length }));
    await hh.page.waitForTimeout(900);
    const r = await hh.page.evaluate(() => ({ v: document.getElementById("obGym").value, on: document.querySelectorAll("#onboard .mo-gyl .obopt.on").length, say: document.querySelector("#onboard .obrow span").textContent }));
    if (pick) { await hh.page.evaluate(() => document.querySelector("#onboard .mo-gyl .obopt").click()); await hh.page.waitForTimeout(100); }
    await hh.ev(obDone); await hh.page.waitForTimeout(300);
    r.pts = JSON.parse(await hh.ev("JSON.stringify(gyms().find(g => g.id === 'ga').pts)")); r.busy = busy; r.errs = hh.errs.slice(0, 3); r.gyms = await hh.ev("gyms().map(g => g.name).join()");
    await hh.browser.close(); return r; };
  const ty = await gymAt(48.85, "Paris Gym");
  check("RW97 a typed name is kept after Find, and no saved gym is picked for it", ty.v === "Paris Gym" && ty.on === 0 && ty.gyms === "Home Gym,Paris Gym" && ty.pts.length === 1, ty);
  check("RW97 Find says what it does in plain sentences, and a second tap while it looks is ignored", ty.busy.say === "Looking for your saved gyms near you." && ty.busy.rows === 1 && /^1 saved gym within [\d.]+ km\. Tap it to pick it\.$/.test(ty.say), [ty.busy, ty.say]);
  const fa = await gymAt(48.85, "", true);
  check("RW97 far away with an empty box: nothing is picked for you; picking the far gym adds no point to it", fa.on === 0 && fa.v === "" && fa.pts.length === 1, fa);
  const ne = await gymAt(51.5005, "");
  check("RW97 at a saved gym with an empty box: it is picked and gets this spot", ne.v === "Home Gym" && ne.on === 1 && ne.pts.length === 2, ne);
  check("RW97 review no page errors", ![ty, fa, ne].some(r => r.errs.length), [ty.errs, fa.errs, ne.errs]);
})();
