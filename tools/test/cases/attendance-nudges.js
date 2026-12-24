/* Recovery 24.9 build, Attendance and Nudges Parts 5 and 6: the attendance record (settings.att), the Today nudges N3, N4, N6, N8,
   N9 and the "Back on the plan" mark, the patterns P1-P6 behind the guard, and the plan-next-week card with its calendar file. */
const { open, check, lines } = require("../lib.js");
const done = (weeks, skip = []) => D => { for (const v of D.log.filter(r => weeks.includes(+r[0]) && /^D[1-6]$/.test(r[1]) && !skip.some(([w, d]) => +r[0] === w && r[1] === d))) { while (v.length < 32) v.push(""); v[7] = "50"; v[8] = "10"; v[9] = "2"; v[29] = "50"; } };
const BAN = /missed|should|must|\blose\b|lost|fail|fall behind|slip|guilt/i;
// 13 weeks of record before the block (d0 Mon 14 Sep 2026): Mon-Sat planned; rate(wd, k) says if that day was done; all start at 18:00
const hist = rate => { let s = "", t = ""; for (let k = 0; k < 91; k++) { const wd = k % 7; if (wd === 6) { s += "."; t += "--"; continue; } const d = rate(wd, k); s += d ? "1" : "0"; t += d ? "20" : "--"; } return { d0: "2026-09-14", s, t }; };
const pat = (wd, k) => wd === 0 || wd === 1 || (wd === 3 ? (k / 7 | 0) % 3 === 0 : (k / 7 | 0) % 4 !== 1);   // Mon and Tue always; Thu 1 week in 3; the rest 3 in 4
const card = (h, k) => h.ev(`(document.querySelector('[data-ri="${k}"]') || {}).innerText || ""`);
const today = h => h.ev(`[...document.querySelectorAll("#view .attn")].map(e => e.innerText).join(" | ")`);
(async () => {
  // the record: week 1 Tue open, the rest of weeks 1-2 done
  let h = await open({ now: "2026-12-30T09:00:00", token: true, mut: done([1, 2], [[1, "D2"]]) }); await h.page.waitForTimeout(400);
  const a = await h.ev(`settings.att`); check("record: week 1 is done, open, done x4, not planned", a && a.d0 === "2026-12-14" && a.s.slice(0, 7) === "101111.", a); await h.browser.close();

  // two copies of the record (another device, the sheet) join day by day: the longer history is never cut
  h = await open({ now: "2026-12-30T09:00:00", token: true, mut: done([1, 2]) }); await h.page.waitForTimeout(300);
  const m = await h.ev(`attMerge({ d0: "2026-12-14", s: "10", t: "1a--" }, ${JSON.stringify({ d0: "2026-09-14", s: "0".repeat(93), t: "--".repeat(93) })})`);
  check("merge: earliest start kept, done beats open, the start time kept", m.d0 === "2026-09-14" && m.s.length === 93 && m.s.slice(91) === "10" && m.t.slice(182, 184) === "1a", m.s.slice(88));
  // a damaged or hostile copy from the sheet never throws, never empties a good record, and never gets in (verifier, PR 401)
  const good = { d0: "2026-11-02", s: "1.0.1..", t: "1c----1d------" }, odd = [null, 5, "x", [], {}, { s: 5 }, { s: "1", t: null, d0: "2026-11-02" }, { s: "1", t: 7, d0: "2026-11-02" },
    { s: "10", t: "1c--", d0: "garbage" }, { s: "10", t: "1c--" }, { s: "10", t: "1c--", d0: "2026-02-31" }, { s: ["1"], t: "1c", d0: "2026-11-02" }, { s: "1".repeat(200000), t: "", d0: "1990-01-01" }, { s: "<img src=x>", t: "<b>", d0: "2026-11-02" }];
  const bad = await h.ev(`(() => { const g = ${JSON.stringify(good)}, out = []; for (const o of ${JSON.stringify(odd)}) for (const m of [() => attMerge(g, o), () => attMerge(o, g)]) {
      try { const r = m(); if (!r || r.d0 > g.d0 || r.s.length < g.s.length || /[^10i.]/.test(r.s) || r.s.length > 3660 || r.t.length !== 2 * r.s.length) out.push(JSON.stringify(o).slice(0, 40) + " -> " + JSON.stringify(r).slice(0, 60)); }
      catch (e) { out.push(JSON.stringify(o).slice(0, 40) + " throws " + e.message); } } return out; })()`);
  check("merge: 14 damaged sheet copies, both ways, keep the good 7-day record and throw nothing", !bad.length, bad);
  const short = await h.ev(`JSON.stringify(attMerge(${JSON.stringify(good)}, { d0: "2026-11-02", s: "11", t: 7 }))`);
  check("merge: a copy with an unreadable time list still joins its days", short === JSON.stringify({ d0: "2026-11-02", s: "110.1..", t: "1c----1d------" }), short);
  const loop = await h.ev(`(async () => { settings.att = ${JSON.stringify(good)}; settings.sheetId = settings.sheetId || "x"; const keep = getRanges;
    getRanges = async () => [[["att", '{"s":"1","t":null,"d0":"2026-11-02"}', "1"], ["zzAttProbe", '"after"', "9999999999999"]], [["999"]]];
    try { await loadSettingsTab(); } finally { getRanges = keep; } return { att: settings.att, after: settings.zzAttProbe }; })()`);
  check("sheet read: a bad att cell does not stop the settings rows after it, and the good record stays", loop.after === "after" && loop.att && loop.att.s.startsWith("1.0.1.."), loop);
  await h.browser.close();

  // N4: yesterday was open, so today names the next session and offers the short version; never the miss
  h = await open({ now: "2026-12-30T09:00:00", token: true, mut: done([1, 2, 3], [[3, "D2"], [3, "D3"]]) }); await h.page.waitForTimeout(500);
  let t = await today(h); check("N4: one short line + short session button, never the miss", /^Short on time\? 25 minutes counts\. Use a short session$/i.test(t) && await h.ev(`!!document.querySelector('.attn [data-act="shrink"]')`) && !BAN.test(t), t);
  // the Back mark: the session done today after an open day
  await h.ev(`for (const x of dayRows(3, "D3")) { x.s[0].reps = "10"; x.s[0].rir = "2"; } ls.set("gl.fin", { "3|D3": 1 }); render()`); await h.page.waitForTimeout(400);
  check("Back mark: done after an open day says Back on the plan", /Back on the plan\./.test(await today(h)), await today(h)); await h.browser.close();

  // N8: 16 days since the last session on a Monday
  h = await open({ now: "2027-01-04T09:00:00", token: true, mut: done([1]) }); await h.page.waitForTimeout(500);
  t = await today(h); check("N8: restart line names the landmark that is today", /Today restarts your plan/.test(t) && /A new week starts today\./.test(t) && !BAN.test(t), t); await h.browser.close();

  // N9: two prompts in a row with no session pause prompts for 7 days
  h = await open({ now: "2026-12-30T09:00:00", token: true, mut: done([1, 2, 3], [[3, "D1"], [3, "D2"], [3, "D3"]]), ls: { "gl.attP": ["2026-12-28", "2026-12-29"] } }); await h.page.waitForTimeout(500);
  t = await today(h); const pz = await h.ev(`ls.get("gl.attPause")`); check("N9: no prompt today, paused until 6 Jan", !/Next up|Short on time/.test(t) && pz === "2027-01-06", { t, pz }); await h.browser.close();

  // N6: the habit line once in the first 12 weeks, and not the next day
  h = await open({ now: "2026-12-23T09:00:00", token: true, mut: done([1, 2]) }); await h.page.waitForTimeout(500);
  t = await today(h); check("N6: habit line in week 2, no fixed day count", /A gym habit usually takes a few months, and one day off does not undo it\./.test(t) && !/\b(21|66) days/.test(t), t); await h.browser.close();
  h = await open({ now: "2026-12-24T09:00:00", token: true, mut: done([1, 2]), ls: { "gl.attHabit": "2026-12-23" } }); await h.page.waitForTimeout(500);
  check("N6: shown once only", !/gym habit/.test(await today(h))); await h.browser.close();

  // patterns: under the guard, a count of what is needed
  h = await open({ hash: "#progress/review", now: "2026-12-27T10:00:00", token: true, mut: done([1, 2]) }); await h.page.waitForTimeout(900); await lines(h);
  t = await card(h, 16); check("guard: fewer than 60 planned sessions shows how many so far", /after 60 planned sessions over 12 weeks\. So far: 12 planned sessions over 2 weeks/.test(t), t); await h.browser.close();

  // patterns with 13 weeks of record + 2 block weeks: P1 Monday, P2 18:00-20:00; Thursday (least reliable) is never named
  const rec = hist(pat);
  h = await open({ hash: "#progress/review", now: "2026-12-27T10:00:00", token: true, mut: done([1, 2]), settings: { att: rec } }); await h.page.waitForTimeout(1000); await lines(h);
  t = await card(h, 16); check("P1 and P2 shown with counts, at most 3, no Thursday, no cause words", /Mondays are your most reliable day: \d+ of \d+ done\./.test(t) && /start between 18:00 and 20:00/.test(t) && !/Thursday/.test(t) && !BAN.test(t) && (await h.ev(`document.querySelectorAll('[data-ri="16"] li').length`)) <= 3, t);
  check("no page errors (patterns)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();

  // N3: on the least reliable weekday (Thursday) the short session comes first; same words as every N3 line
  h = await open({ now: "2026-12-31T09:00:00", token: true, mut: done([1, 2, 3]), settings: { att: rec } }); await h.page.waitForTimeout(600);
  t = await today(h); check("N3: Thursday offers the short session first, never names the weekday", /^Short on time\? 25 minutes counts\. And 25 minutes can turn into 60\. Use a short session$/i.test(t), t); await h.browser.close();

  // teen: P1-P4 only (no best run, no bed link), no calendar file
  h = await open({ hash: "#progress/review", now: "2026-12-27T10:00:00", token: true, mut: done([1, 2]), settings: { att: rec, dob: "2011-03-01", ageOk: { band: "teen", guardian: true, at: "2026-12-18" } } }); await h.page.waitForTimeout(1000); await lines(h);
  t = await card(h, 16); const c15 = await card(h, 15); check("teen: no best run line, no calendar button", !/best run/i.test(t) && !/calendar/i.test(c15) && /Plan next week/.test(c15), { t, c15 }); await h.browser.close();

  // RI15: set a time, keep it next week, download the calendar file with a 30-minute alarm
  h = await open({ hash: "#progress/review", now: "2026-12-27T10:00:00", token: true, mut: done([1, 2]) }); await h.page.waitForTimeout(900); await lines(h);
  const rw = await h.ev(`[...document.querySelectorAll('[data-ri="15"] .attrow input')].map(e => e.getAttribute("aria-label"))`);
  check("RI15: one time box for each of the 6 sessions, each named by its day only", JSON.stringify(rw) === JSON.stringify(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => "Start time for " + d)), rw);
  await h.page.fill('[data-attt="3|D1"]', "18:30"); await h.page.dispatchEvent('[data-attt="3|D1"]', "change"); await h.page.waitForTimeout(300);
  check("RI15: saving a time does not redraw the card (the box keeps the focus while typing)", await h.ev(`(() => { const e = document.querySelector('[data-attt="3|D1"]'); e.focus(); e.dispatchEvent(new Event("change", { bubbles: true })); return document.activeElement === e; })()`));
  check("RI15: the time is saved per week and session", (await h.ev(`JSON.stringify(settings.attPlan)`)) === JSON.stringify({ 3: { D1: { t: "18:30" } } }));
  const [dl] = await Promise.all([h.page.waitForEvent("download"), h.page.click('[data-act="attics"]')]);
  const ics = require("fs").readFileSync(await dl.path(), "utf8");
  check("calendar file: one session on Mon 28 Dec 18:30 with an alarm 30 minutes before", /DTSTART:20261228T183000/.test(ics) && /TRIGGER:-PT30M/.test(ics) && (ics.match(/BEGIN:VEVENT/g) || []).length === 1 && !BAN.test(ics), ics.slice(0, 300));
  await h.page.click('[data-act="attcope"]'); await h.page.waitForTimeout(200);
  check("coping line is kept once a block", (await h.ev(`JSON.stringify(settings.attCope)`)) === '{"1":1}');
  // own training days (the plan's day names moved): the row and the calendar file use the session's own day
  await h.ev(`(() => { for (const v of D.prog) if (String(v[0]).trim() === "D6") v[1] = "Sun"; cdCache = null; settings.attPlan = { 3: { D6: { t: "10:00" } } }; render(); })()`); await h.page.waitForTimeout(300);
  const [dl2] = await Promise.all([h.page.waitForEvent("download"), h.page.click('[data-act="attics"]')]), ics2 = require("fs").readFileSync(await dl2.path(), "utf8");
  check("own days: a session moved to Sunday is named Sun and goes in the calendar on Sun 3 Jan", /DTSTART:20270103T100000/.test(ics2) && await h.ev(`document.querySelector('[data-attt="3|D6"]').getAttribute("aria-label")`) === "Start time for Sun", ics2.slice(0, 250));
  check("no page errors (plan card)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
