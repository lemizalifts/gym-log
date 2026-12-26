/* The Sunday review and the week change: who applies the week's suggestions and when, and which week Progress shows.
   Fake sheet; the clock is moved. Applied once per week, in the person's own block, never in coach view or before the true Monday. */
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
const iso = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// a block that starts on `start`, with every session and weigh-in done up to `upto`, and a suggestion in the week 4 review
const block = (start, upto) => { const D = JSON.parse(JSON.stringify(require("../seed.json"))); D.targets.find(r => String(r[0]).startsWith("Week 1 start"))[1] = start;
  for (const v of D.log) { const n = /^D(\d)$/.exec(v[1]); if (!n) continue; const d = iso(start, (v[0] - 1) * 7 + +n[1] - 1); if (d > upto) continue; while (v.length < 48) v.push("");
    const kg = String(58 + 2 * +v[0]); v[7] = kg; for (let k = 0; k < Math.min(5, +v[3] || 3); k++) { v[8 + 2 * k] = "10"; v[9 + 2 * k] = "1"; v[29 + k] = kg; } v[47] = d + "T18:05"; }
  D.daily.forEach((r, i) => { if (iso(start, i - 4) > upto) return; while (r.length < 68) r.push(""); r[8] = "80"; });
  const w4 = D.review[4]; while (w4.length < 60) w4.push(""); w4[53] = "ADD"; w4[58] = "HOLD"; return D; };
const phone = async (D, S, now, more) => { const n = S.reads.length, h = await open(Object.assign({ token: true, tz: "Europe/London", google: S.handler, now, hash: "#today", mut: X => { for (const k in X) delete X[k]; Object.assign(X, JSON.parse(JSON.stringify(D))); } }, more));
  for (let t = 0; t < 60 && !S.reads.slice(n).some(r => r.includes("Log!A5:AV700")); t++) await h.page.waitForTimeout(150); await h.page.waitForTimeout(700); return h; };
const go = async (h, r) => { await h.page.evaluate(x => { location.hash = "#" + x; }, r); await h.page.waitForTimeout(700); };
const jump = async (h, t) => { await h.page.clock.setSystemTime(new Date(t)); await h.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await h.page.waitForTimeout(500); };
const card = async h => { await go(h, "today"); return h.page.evaluate(() => { const c = document.querySelector(".rvday"); return c ? c.dataset.rvw : null; }); };

// The app stays open: Progress moves to the new week with Today and Train, but a week picked by hand stays
const roll = async () => { const D = block("2027-03-01", "2027-03-28"), h = await phone(D, F.make(D), "2027-03-28T20:00:00Z", { hash: "#progress/overview" });
  await go(h, "progress/overview"); await jump(h, "2027-03-29T09:00:00Z"); let w = await h.ev("pWeek"); check("open from Sunday to Monday: Progress shows week 5, not week 4", w === 5, w);
  await h.page.click("[data-act=pdown]"); await h.page.click("[data-act=pdown]"); await jump(h, "2027-04-05T09:00:00Z"); w = await h.ev("pWeek"); check("a Progress week picked by hand stays", w === 3, w);
  // the Sunday review is left open overnight: it stays while it is read, and the other Progress pages show the true week
  const g = await phone(D, F.make(D), "2027-03-28T20:00:00Z"); await go(g, "progress/review"); const s = [await g.ev("pWeek")]; await jump(g, "2027-03-29T09:00:00Z"); s.push(await g.ev("pWeek"));
  await go(g, "progress/overview"); s.push(await g.ev("pWeek")); await go(g, "today"); await jump(g, "2027-04-05T09:00:00Z"); await go(g, "progress/overview"); s.push(await g.ev("pWeek"));
  check("a review left open over midnight stays; Overview then shows week 5, and week 6 a week later", s[1] === s[0] && s[2] === 5 && s[3] === 6, s); await g.browser.close();
  // "Pick a focus" (hold the Progress tab) opens the review on this week: the app chose that week, so it moves on too
  const f = await phone(D, F.make(D), "2027-03-28T20:00:00Z"); await f.ev('holdGo("focus"); 1'); await f.page.waitForTimeout(700); const q = [await f.ev("pWeek")]; await go(f, "today"); await jump(f, "2027-03-29T09:00:00Z"); await go(f, "progress/overview"); q.push(await f.ev("pWeek"));
  check("after Pick a focus in week 4, Progress shows week 5 the next day", q.join() === "4,5", q); await f.browser.close();
  await h.browser.close(); };
// On Monday the card still says week 4, so its link opens week 4, where the ADD, HOLD and CUT buttons are
const monday = async () => { const D = block("2027-03-01", "2027-03-28"), h = await phone(D, F.make(D), "2027-03-29T14:00:00Z"); const c = await card(h);
  await h.page.click(".rvday .rvdgo"); await h.page.waitForTimeout(700); const w = await h.ev("pWeek"), n = await h.page.evaluate(() => document.querySelectorAll("#view .dec[data-dec]").length);
  check("Monday: the week 4 review card opens the review of week 4", c === "4" && w === 4 && n > 0, { c, w, n });
  await go(h, "progress/overview"); const o = await h.ev("pWeek"); check("and Overview after it shows this week, 5", o === 5, o); await h.browser.close(); };
// "Back to my sheet" with a slow signal: until the coach's own sheet is read, the lifter's week 8 is still in memory
const wayBack = async early => { const mine = block("2027-03-01", "2027-03-28"), theirs = block("2027-02-01", "2027-03-28"), S = F.make(mine), L = F.make(theirs); let slow = 0, slowL = 0;
  const w8 = theirs.review[8]; while (w8.length < 60) w8.push(""); w8[53] = w8[58] = "CUT"; L.set("Weekly Review", 15, 53, "CUT"); L.set("Weekly Review", 15, 58, "CUT");
  const h = await phone(mine, S, "2027-03-29T12:00:00Z"); await h.page.waitForTimeout(2500);
  await h.page.route(/sheets\.googleapis/, async r => { const u = new URL(r.request().url()); if (/LIFTER123/.test(u)) { if (slowL && r.request().method() === "GET") await new Promise(z => setTimeout(z, slowL)); return L.handler(r, u); } if (slow && r.request().method() === "GET") await new Promise(z => setTimeout(z, slow)); return S.handler(r, u); });
  if (early) slowL = 3000;   // the coach goes back before the lifter's sheet has loaded
  await h.ev('pickSheet = async () => "LIFTER123"; cvOpen(); 1'); await h.page.waitForTimeout(early ? 1200 : 3500); const wk = await h.ev("!!CV() && planFor(today0()).week"), b0 = await h.ev("ls.get('gl.badgesSeen').length");
  if (early) await go(h, "train"); slow = 3000; await h.page.evaluate(() => document.querySelector("[data-act=cvexit]").click()); await h.page.waitForTimeout(200); await go(h, "train"); await h.page.waitForTimeout(9000);
  const r = S.get("Weekly Review", 15) || [], a = await h.ev("settings.rvAutoW"); check(`back from coach view${early ? " before the lifter's sheet has loaded" : ""}: no decision or badge of the lifter goes to the coach`, wk === (early ? 5 : 9) && !r[54] && !r[59] && a === 4 && await h.ev("ls.get('gl.badgesSeen').length") === b0, { wk, a, r: r.slice(53, 60) }); await h.browser.close(); };
// C40: Monday 05:00 on a phone that is ahead must not apply the week 4 review on Wednesday; the true Monday still applies it
const early = async () => { const REAL = "2027-01-27T12:00:00Z", D = block("2027-01-04", "2027-01-26"), S = F.make(D), h = await phone(D, S, REAL); let site = REAL;
  await h.page.route("**/config.js", (route, q) => q.method() === "HEAD" ? route.fulfill({ status: 200, headers: site ? { date: new Date(site).toUTCString() } : {} }) : route.fallback());
  const open2 = async t => { await jump(h, t); await h.page.reload(); await h.page.waitForTimeout(3000); const r = S.get("Weekly Review", 11); return [r[54] || "", r[59] || ""].join(); };
  const a = await open2("2027-02-01T12:00:00Z"), b = await open2(REAL); check("clock ahead to Monday: the week 4 review is not applied on Wednesday, and nothing is left in the sheet", a === "," && b === ",", { a, b });
  site = null; await h.page.clock.setSystemTime(new Date("2027-02-01T12:00:00Z")); await h.ev("rvAuto.next = 1; render()"); await h.page.waitForTimeout(2000); const n = S.get("Weekly Review", 11); check("the site said too early, then gives no answer: still not applied", !n[54] && !n[59], n.slice(53, 60));
  await h.page.clock.setSystemTime(new Date(REAL)); site = "2027-02-01T12:00:00Z"; const c = await open2(site); check("the true Monday: the suggestions are applied as before", c === "HOLD,ADD", c); await h.browser.close(); };
// A coach has a lifter's sheet open when Monday comes. The lifter is in week 11, the coach in week 5: the coach's own review must still be applied
const coachView = async () => { const mine = block("2027-03-01", "2027-03-28"), theirs = block("2027-01-18", "2027-03-28"), S = F.make(mine), L = F.make(theirs);
  const w10 = theirs.review[10]; while (w10.length < 60) w10.push(""); w10[53] = "CUT"; w10[58] = "CUT"; L.set("Weekly Review", 17, 53, "CUT"); L.set("Weekly Review", 17, 58, "CUT");
  const h = await phone(mine, S, "2027-03-28T20:00:00Z"); await h.page.route(/LIFTER123/, r => L.handler(r, new URL(r.request().url())));
  const badges = () => h.ev("JSON.stringify(ls.get('gl.badgesSeen'))"), b0 = await badges(); await h.page.waitForTimeout(2500); const n = S.writes.length;   // the coach's own settings write goes out 1.5 s after the open
  await h.ev('pickSheet = async () => "LIFTER123"; cvOpen()'); await h.page.waitForTimeout(3000); const wk = await h.ev("!!CV() && planFor(today0()).week");
  await jump(h, "2027-03-29T12:00:00Z"); await h.ev("render()"); await h.page.waitForTimeout(2500); const inView = [await h.ev("settings.rvAutoW || 0"), await h.ev("Object.keys(ls.get('gl.rvauto', {})).join()"), L.writes.length, S.writes.length - n, S.writes.slice(n).flat().map(d => d.range).join()];
  await h.ev("cvExit()"); await h.page.waitForTimeout(3500); const r = S.get("Weekly Review", 11);
  check("coach view on Monday: nothing is marked as reviewed and no sheet is written", wk === 10 && inView[0] === 3 && inView[2] === 0 && inView[3] === 0, { wk, inView });
  check("back on the coach's own sheet: the coach's week 4 suggestions are applied", (r[54] || "") + "," + (r[59] || "") === "ADD,ADD", r.slice(53, 60));
  check("coach view leaves the coach's badges alone", await badges() === b0, b0); await h.browser.close(); };
(async () => { await Promise.all([coachView(), wayBack(), wayBack(true), early(), monday(), roll()]); })();
