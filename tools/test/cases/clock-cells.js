/* Clock cells T56, T58, T59 and C40 on the fake sheet, with a second phone on the same sheet: the Sunday review and the
   rest timer on both clock-change Sundays, a clock moved forward and back, and settings saved while a clock is ahead. */
const { open, check, logSet } = require("../lib.js"), F = require("../fakesheet.js");
const iso = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// a block that starts on `start`, with every session and weigh-in done up to `upto`, and a suggestion in the week 4 review
const block = (start, upto) => { const D = JSON.parse(JSON.stringify(require("../seed.json"))); D.targets.find(r => String(r[0]).startsWith("Week 1 start"))[1] = start;
  for (const v of D.log) { const n = /^D(\d)$/.exec(v[1]); if (!n) continue; const d = iso(start, (v[0] - 1) * 7 + +n[1] - 1); if (d > upto) continue; while (v.length < 48) v.push("");
    v[7] = "60"; for (let k = 0; k < Math.min(5, +v[3] || 3); k++) { v[8 + 2 * k] = "10"; v[9 + 2 * k] = "1"; v[29 + k] = "60"; } v[47] = d + "T18:05"; }
  D.daily.forEach((r, i) => { if (iso(start, i - 4) > upto) return; while (r.length < 68) r.push(""); r[8] = "80"; });
  const w4 = D.review[4]; while (w4.length < 60) w4.push(""); w4[53] = "ADD"; w4[58] = "HOLD"; return D; };
const phone = async (D, S, now, more) => { const n = S.reads.length, h = await open(Object.assign({ token: true, tz: "Europe/London", google: S.handler, now, hash: "#today", mut: X => { for (const k in X) delete X[k]; Object.assign(X, JSON.parse(JSON.stringify(D))); } }, more));
  for (let t = 0; t < 60 && !S.reads.slice(n).some(r => r.includes("Log!A5:AV700")); t++) await h.page.waitForTimeout(150); await h.page.waitForTimeout(700); return h; };
const go = async (h, r) => { await h.page.evaluate(x => { location.hash = "#" + x; }, r); await h.page.waitForTimeout(700); };
const jump = async (h, t) => { await h.page.clock.setSystemTime(new Date(t)); await h.page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await h.page.waitForTimeout(500); };
const card = async h => { await go(h, "today"); return h.page.evaluate(() => { const c = document.querySelector(".rvday"); return c ? c.dataset.rvw : null; }); };
const on = h => h.page.evaluate(() => [...document.querySelectorAll("#view .dec[data-dec] button.on")].map(b => b.dataset.v).join());

// T58 + T59: both clock-change Sundays are the review day of week 4, and a rest runs its true length over the change
const change = async (start, sun, locale) => { const D = block(start, sun), S = F.make(D), h = await phone(D, S, sun + "T00:58:30Z", { locale }), o = {};
  o.card = await card(h); await go(h, "progress/review"); await h.page.click('#view .dec[data-dec="BC"] button[data-v="ADD"]'); await h.page.waitForTimeout(1500); o.sheet = (S.get("Weekly Review", 11) || [])[54];
  await jump(h, sun + "T01:00:30Z"); await h.page.reload(); await h.page.waitForTimeout(1500); o.cardAfter = await card(h);
  // the set is logged last: a session that ended in the last 4 hours keeps the app on Saturday until 04:00 (Kyle's night rule)
  await h.page.clock.setSystemTime(new Date(sun + "T00:58:30Z")); await h.page.waitForTimeout(300); await go(h, "train"); await h.ev('week = 5; day = "D1"; curEx = 0; render()'); await h.page.waitForTimeout(300); await logSet(h, await h.ev("rows.indexOf(dayRows(week, day)[0])"), 0, 8, 2, 60); await h.page.waitForTimeout(500);
  const left = () => h.page.evaluate(() => { const [m, s] = document.getElementById("tT").textContent.split(":"); return document.getElementById("timer").classList.contains("on") ? +m * 60 + +s : -1; });
  const a = await left(); await h.page.clock.fastForward(100000); await h.page.waitForTimeout(300); o.rest = a - await left();
  await h.page.reload(); await h.page.waitForTimeout(2000); o.again = await left();
  const b = await phone(D, S, sun + "T12:00:00Z", { locale: "en-US" }); o.card2 = await card(b); await go(b, "progress/review"); o.on2 = await on(b);
  o.dates = await b.ev("JSON.stringify([...Array(170).keys()].map(i => isoDay(dateForIndex(i))))") === JSON.stringify([...Array(170).keys()].map(i => iso(start, i - 4)));
  o.errs = [...h.errs, ...b.errs].slice(0, 2); await h.browser.close(); await b.browser.close();
  check(`${sun} (${locale}): review of week 4 shows before and after the clock change, and on a second phone`, o.card === "4" && o.cardAfter === "4" && o.card2 === "4", o);
  check(`${sun}: ADD is in the sheet and on the second phone`, o.sheet === "ADD" && o.on2 === "ADD", o);
  check(`${sun}: 100 s of rest take 100 s off the timer, and a reload keeps it`, o.rest >= 99 && o.rest <= 104 && o.again > 0, o);
  check(`${sun}: every check-in row keeps its date`, o.dates && !o.errs.length, o); };

// C40 + T56: forward gives no streak, badge or check-in, and back again nothing is lost
const cheat = async () => { const REAL = "2027-01-27T12:00:00Z", D = block("2027-01-04", "2027-01-26"), S = F.make(D), h = await phone(D, S, REAL);
  const st = async () => { await go(h, "today"); await h.ev("badgeCheck()"); return h.ev("JSON.stringify([streaks(), ls.get('gl.badgesSeen'), ls.get('gl.badgeWhen', {})])"); };
  const s0 = await st(), p0 = JSON.parse(s0), log = JSON.stringify([S.tabs.Log.rows, S.tabs.Daily.rows]);
  for (const t of ["2027-01-31", "2027-02-28", "2037-01-31", "2017-01-29"]) { await jump(h, t + "T12:00:00Z"); const s = JSON.parse(await st());
    check(`clock at ${t}: no longer streak, no more sessions, check-ins or badges`, s[0].weeks <= p0[0].weeks && s[0].best === p0[0].best && s[0].sessions === p0[0].sessions && s[0].checks <= p0[0].checks && JSON.stringify(s.slice(1)) === JSON.stringify(p0.slice(1)), s[0]); }
  await jump(h, REAL); const c = await card(h), s1 = await st(), b = await phone(D, S, REAL), s2 = await b.ev("JSON.stringify(streaks())");
  check("clock right again: same streaks and badges, no review card on a Wednesday", s1 === s0 && c === null, { c, s1 });
  check("clock right again: the Log and Daily tabs did not change, and a second phone has the same streaks", JSON.stringify([S.tabs.Log.rows, S.tabs.Daily.rows]) === log && s2 === JSON.stringify(p0[0]), s2);
  await h.browser.close(); await b.browser.close(); };

// T56: a setting and a gym saved while phone A's clock is 10 years ahead can still be changed on phone B
const ahead = async () => { const REAL = "2027-03-24T12:00:00Z", D = block("2027-03-01", "2027-03-23"), S = F.make(D), a = await phone(D, S, "2037-03-24T12:00:00Z");
  const put = async (h, steps, gym) => { await h.ev(`settings.stepGoal = ${steps}; settings.gyms = [Object.assign({ id: "g1", pts: [], has: {}, swaps: {} }, (settings.gyms || [])[0], { name: "${gym}" })]; saveSettings(); gymSyncSoon()`); await h.page.waitForTimeout(3000); };
  const got = h => h.ev("[settings.stepGoal, ((settings.gyms || [])[0] || {}).name].join()");
  await put(a, 9000, "Old name"); await a.page.clock.setSystemTime(new Date(REAL)); const b = await phone(D, S, REAL); await b.page.waitForTimeout(1500); const b0 = await got(b); await put(b, 12000, "New name");
  await a.page.reload(); await a.page.waitForTimeout(3500); await b.page.reload(); await b.page.waitForTimeout(3500); const r = [b0, await got(a), await got(b)];
  check("a setting and a gym saved with the clock 10 years ahead: a later change on a second phone stays on both phones", r.join("|") === "9000,Old name|12000,New name|12000,New name", r);
  await put(a, 10000, "A name"); await b.page.clock.fastForward(1000); await put(b, 11000, "B name"); for (const h of [a, b, a]) { await h.page.reload(); await h.page.waitForTimeout(3500); }
  const q = [await got(a), await got(b)]; check("both phones change them before either reads the other's change: both end on the same, the last one saved", q[0] === "11000,B name" && q[1] === q[0], q);
  const gy = S.tabs.Gyms, row = gy.rows.find(x => x && x[1] === "B name"); row[6] = "24/03/2099"; await a.page.evaluate(() => { const s = JSON.parse(localStorage["gl.settings"]); s.gyms[0].upd = "24/03/2099"; localStorage["gl.settings"] = JSON.stringify(s); });
  await a.page.reload(); await a.page.waitForTimeout(3000); await put(a, 11000, "C name"); check("a broken date in the Gyms tab: the next change gets a real date again", /^2027-/.test((gy.rows.find(x => x && x[1] === "C name") || [])[6] || ""), gy.rows);
  await a.browser.close(); await b.browser.close(); };
// SH12 + T56: phone B is open and has not read phone A's change (A's clock is 10 years ahead); B changes the same setting
const aheadUnread = async () => { const REAL = "2027-03-24T12:00:00Z", D = block("2027-03-01", "2027-03-23"), S = F.make(D), b = await phone(D, S, REAL); await b.page.waitForTimeout(1500);
  const a = await phone(D, S, "2037-03-24T12:00:00Z"), cell = () => ((S.tabs["App settings"].rows.find(x => x && x[0] === "stepGoal") || [])[1] || "").replace(/^'/, "");
  await a.ev("settings.stepGoal = 9000; saveSettings()"); for (let t = 0; t < 40 && cell() !== "9000"; t++) await a.page.waitForTimeout(150);
  const a0 = cell(); await b.ev("settings.stepGoal = 12000; saveSettings()"); for (let t = 0; t < 60 && cell() !== "12000"; t++) await b.page.waitForTimeout(150); await b.page.waitForTimeout(800);
  const r = [a0, cell(), await b.ev("settings.stepGoal")]; await a.page.clock.setSystemTime(new Date(REAL)); await a.page.reload(); await a.page.waitForTimeout(3500); r.push(await a.ev("settings.stepGoal"));
  check("a setting changed on a phone that has not read the other phone's change (clock 10 years ahead) stays, in the sheet and on both phones", r.join() === "9000,12000,12000,12000", r);
  await a.browser.close(); await b.browser.close(); };
(async () => { await Promise.all([ahead(), aheadUnread(), change("2027-10-04", "2027-10-31", "en-GB"), change("2027-03-01", "2027-03-28", "en-GB-u-hc-h12"), cheat()]); })();
