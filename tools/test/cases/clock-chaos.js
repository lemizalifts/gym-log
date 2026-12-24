/* Clock, locale and "impatient user" bugs found on 1.274.0 (thread "Hunt date, clock and settings bugs", 22 Dec).
   Each check failed on 1.274.0. Runs the phone in Europe/London so the October and March clock changes are real. */
const { open, check } = require("../lib.js");
const setStart = s => D => { D.targets.find(r => /^Week 1 start/.test(r[0] || ""))[1] = s; };
const away = async (h, ms) => {   // the phone goes to the background, time passes, the app comes back to the front
  const vis = v => h.page.evaluate(v => { Object.defineProperty(document, "visibilityState", { value: v ? "visible" : "hidden", configurable: true }); Object.defineProperty(document, "hidden", { value: !v, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, v);
  await vis(false); await h.page.clock.fastForward(ms); await vis(true); await h.page.waitForTimeout(2500); };
const top = h => h.ev(`document.querySelector("#top").innerText.replace(/\\s+/g, " ")`);
(async () => {
  // 1. A block that starts in summer time and runs past the October clock change (31 Oct 2027)
  let h = await open({ tz: "Europe/London", now: "2027-11-02T09:00:00", mut: setStart("2027-10-04") });
  let r = await h.ev(`(() => { const i = dailyIndexFor(today0()); return { key: dayKey(i), code: planFor(dateForIndex(i)).code }; })()`);
  check("after the October clock change, today's row is today (Tue 2 Nov), not Mon 1 Nov", r.key === "2027-11-02" && r.code === "D2", r);
  const t = await top(h); check("Today's header says Today, with no Back to today button", /^TODAY/i.test(t) && !/Back to today/.test(t), t);
  await h.ev(`location.hash = "#plan/week"`); await h.page.waitForTimeout(300);
  const pw = await h.ev(`document.querySelector("#view").innerText.replace(/\\s+/g, " ")`);
  check("Plan week 5 starts Mon 1 Nov, and Sun 31 Oct is not in it", /MON 1 NOV/i.test(pw) && !/31 OCT/i.test(pw), pw.slice(0, 160));
  await h.browser.close();

  // 2. Spring: the 7 days before Mon 29 Mar 2027 (clocks went forward on Sun 28 Mar) are 23 to 29 Mar
  h = await open({ tz: "Europe/London", now: "2027-03-29T09:00:00", mut: setStart("2027-03-01") });
  r = await h.ev(`(() => { const t0 = today0(); return [...Array(7)].map((_, k) => isoDay(addD(t0, k - 6))); })()`).catch(e => String(e));
  check("a 7-day window across the March clock change has 7 different days", Array.isArray(r) && new Set(r).size === 7 && r[0] === "2027-03-23", r);
  await h.browser.close();

  // 3. The phone's clock is past the end of a 24-week block (or set years ahead)
  h = await open({ tz: "Europe/London", now: "2027-06-10T09:00:00" });
  r = await h.ev(`[...defaultPick(), maxWeek()]`);
  check("after week 24, Train opens the block's last week, not Intro day 1", r[0] > 0 && r[0] === r[2], r);
  const ta = await top(h);
  check("after the block, Today has no Back to today button that does nothing", !/Back to today/.test(ta), ta);
  check("after the block, Today says the block has ended", /block ended/i.test(await h.ev(`document.querySelector("#view").innerText`)));
  await h.browser.close();

  // 4. Numbers and times as a sheet in another region shows them
  h = await open({ hash: "#me" });
  r = await h.ev(`[num("1.234,5"), num("82,5"), num("1,234.5"), num("1 234"), num("80"), num("-2,5"), num("82.5."), num("0,125"), num("7,375"), num("1.234.567")]`);
  check("numbers with both marks, decimal commas and stray dots read right (1.234,5 / 82,5 / 82.5.)", JSON.stringify(r) === JSON.stringify([1234.5, 82.5, 1234.5, 1234, 80, -2.5, 82.5, 0.125, 7.375, 1234567]), r);
  r = await h.ev(`["82.5,", "22.5,", "62.5,0", "82.5kg, hard", "82.5,85", "7.5, 8", "82,5.", "82,5.0", "1.234.567,8", "1,234,567.8"].map(num)`);
  check("a comma typed after the decimal point (82.5, / 82.5kg, hard / 7.5, 8) and a dot after a decimal comma (82,5.) never make the number 10 times bigger", JSON.stringify(r) === JSON.stringify([82.5, 22.5, 62.5, 82.5, 82.5, 7.5, 82.5, 82.5, 1234567.8, 1234567.8]), r);
  r = await h.ev(`[intN("12,345"), intN("12.345"), intN("10,000 steps"), intN("8000")]`).catch(e => String(e).slice(0, 80));
  check("steps written 12,345 or 12.345 read as 12345", JSON.stringify(r) === JSON.stringify([12345, 12345, 10000, 8000]), r);
  r = await h.ev(`[cardioTime(["", "", "", "", "", "", "6:30 PM"]), cardioTime(["", "", "", "", "", "", "18:30"]), cardioTime(["", "", "", "", "", "", "12:05 AM"]), new Date(hhmmAt("7:15 pm")).getHours()]`);
  check("12-hour times from the sheet (6:30 PM) read as 24-hour times", JSON.stringify(r) === JSON.stringify([1110, 1110, 5, 19]), r);

  // 5. A check-in answer saves after the person has already left Today (Me page open): no crash
  r = await h.ev(`(() => { try { updateSecTicks(); return "ok"; } catch (e) { return String(e); } })()`);
  check("the check-in ticks update with the Me page open and do not crash", r === "ok", r);
  await h.browser.close();

  // 6. Type a weight, then tap the previous day (or Back to today) within half a second
  h = await open({ hash: "#today", now: "2026-12-16T09:00:00" });
  r = await h.ev(`(async () => { const i = tDay; queueCell("I", "81.4", null); tDay = i - 1; render(); await new Promise(z => setTimeout(z, 800));
    return { today: (D.daily[i] || [])[8], yesterday: (D.daily[i - 1] || [])[8] }; })()`);
  check("a weight typed for today stays on today when the day changes before it saves", r.today === "81.4" && r.yesterday !== "81.4", r);
  r = await h.ev(`(async () => { const i = tDay; tDay = i - 1; render(); queueCell("I", "79.9", null); tDay = null; render(); await new Promise(z => setTimeout(z, 800));
    return { day: (D.daily[i - 1] || [])[8], first: (D.daily[0] || [])[8], junk: "null" in D.daily }; })()`);
  check("Back to today before the save keeps the answer on the day it was typed for", r.day === "79.9" && r.first !== "79.9" && !r.junk, r);

  h.state.mode = "offline";
  // 7. A whole book pasted into a note: Google refuses cells over 50,000 characters, which would block every later write
  r = await h.ev(`(() => { enqueue([{ range: "Daily!BP10", values: [["x".repeat(200000)]] }]); const q = queue[queue.length - 1]; return q ? String(q.data[0].values[0][0]).length : 0; })()`).catch(e => String(e));
  check("a pasted text is cut to fit one sheet cell (50,000 characters)", typeof r === "number" && r > 0 && r <= 50000, r);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // 8. 2147483648 pasted into a load: 1-billion-kg warm-ups, and on a plate-loaded machine a plate list that filled the memory (the tab crashed)
  h = await open({ hash: "#train", now: "2026-12-16T09:00:00", token: true });
  r = await h.ev(`(() => { const t = Date.now(), p = platesFor(1073741824); return { n: p.out.length, ms: Date.now() - t }; })()`).catch(e => String(e));
  check("the plate list for an impossible load comes back at once, with no plates", r && r.n === 0 && r.ms < 200, r);
  r = await h.page.evaluate(() => { const ld = document.querySelector(".card[data-i] [data-a=load]"); ld.value = "2147483648"; ld.dispatchEvent(new Event("input", { bubbles: true })); ld.dispatchEvent(new Event("change", { bubbles: true })); return new Promise(z => setTimeout(() => z({ v: ld.value, card: document.querySelector(".card[data-i]").innerText }), 400)); });
  check("a load over 1,500 is refused with a reason, and no warm-up uses it", r.v === "" && /more than any real load/.test(r.card) && !/1073741823/.test(r.card), { v: r.v, card: r.card.slice(0, 200) });
  r = await h.page.evaluate(() => { const ld = document.querySelector(".card[data-i] [data-a=load]"); ld.value = "82.5,"; ld.dispatchEvent(new Event("input", { bubbles: true })); ld.dispatchEvent(new Event("change", { bubbles: true })); return new Promise(z => setTimeout(() => z({ v: ld.value, card: document.querySelector(".card[data-i]").innerText }), 400)); });
  check("82.5, typed in the Load box is kept as 82.5, not 825", r.v !== "" && parseFloat(r.v) === 82.5 && /WARM-UP/i.test(r.card) && Math.max(...((/WARM-UP([^\n]*)/i.exec(r.card) || ["", ""])[1].match(/\d+(?:\.\d+)?(?= ×)/g) || [999]).map(Number)) < 82.5, { v: r.v, card: r.card.slice(0, 200) });
  check("no page errors on Train", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // 9. Week 1 start with a year typed wrong (1926, 2100), or a Wednesday on a Monday-to-Saturday plan
  h = await open({ hash: "#me", now: "2026-12-16T09:00:00", token: true });
  r = await h.ev(`[startDateErr("1926-12-14"), startDateErr("2100-12-13"), startDateErr("2026-12-16"), startDateErr("2026-12-21"), nbDateErr("2099-01-05")]`).catch(e => [String(e).slice(0, 80)]);
  check("a block start decades away or not on a Monday is refused with a reason", !!r[0] && !!r[1] && /Monday/.test(r[2]) && r[3] === "" && /12 months/.test(r[4]), r);
  r = await h.page.evaluate(() => { const el = document.getElementById("pStart"); if (!el) return "no field"; el.value = "1926-12-14"; el.dispatchEvent(new Event("change", { bubbles: true })); return new Promise(z => setTimeout(() => z(el.value), 300)); });
  check("Me › Week 1 start keeps the old date after a wrong year", r === "2026-12-14", r);
  check("the wrong start date is not written to the sheet", !h.writes.some(w => /Targets!B/.test(w) && /1926/.test(w)));
  await h.browser.close();

  // 10. The app left open on Today, or on Train, for 16 days (never closed), then used again
  h = await open({ tz: "Europe/London", now: "2026-12-14T09:00:00", hash: "#today" });
  await away(h, 16 * 864e5);
  r = await h.ev(`[dayKey(tDay), document.querySelector("#top").innerText.replace(/\\s+/g, " ").slice(0, 30)]`);
  check("Today left open for 16 days moves to the real today (Wed 30 Dec)", r[0] === "2026-12-30" && /^TODAY Wed 30\b/i.test(r[1]), r);
  await h.browser.close();
  h = await open({ tz: "Europe/London", now: "2026-12-14T09:00:00", hash: "#train" });
  await away(h, 16 * 864e5);
  r = await h.ev(`[week, day]`);
  check("Train left open for 16 days opens today's session (week 3, D3), not week 1", r[0] === 3 && r[1] === "D3", r);
  await h.browser.close();
  // a voice note typed on the week 1 session, the phone put away for 2 days with the note sheet open
  h = await open({ tz: "Europe/London", now: "2026-12-14T09:00:00", hash: "#train" });
  await h.ev(`openVoice()`); await h.page.waitForTimeout(400); await h.ev(`$("vtext").value = "Pendulum squat seat on 4"`);
  await away(h, 2 * 864e5);
  r = await h.ev(`[week, day, $("vtext").value]`);
  check("a voice note left open keeps its session and its words when the day changes", r[0] === 1 && r[1] === "D1" && r[2] === "Pendulum squat seat on 4", r);
  await h.browser.close();
  // Kyle's feedback 22 Dec 00:40: "my morning tab says now ... but I haven't slept yet (my day is complete in the log)"
  h = await open({ tz: "Europe/London", now: "2026-12-17T00:40:00", hash: "#today", ls: { "gl.dayDone": "Wed Dec 16 2026" } });
  r = await h.ev(`[dayKey(dailyIndexFor(today0())), document.querySelector("#top").innerText.replace(/\\s+/g, " ").slice(0, 20)]`);
  check("at 00:40 after a finished day, Today is still that day (Wed 16 Dec) until 04:00", r[0] === "2026-12-16" && /^TODAY Wed 16\b/i.test(r[1]), r);
  await h.browser.close();
  h = await open({ tz: "Europe/London", now: "2026-12-17T00:40:00", hash: "#today" });
  r = await h.ev(`[...document.querySelectorAll(".tnode.now, details.sec[open]")].map(e => e.dataset.node || e.dataset.sec)`);
  check("at 00:40, before any sleep, the Morning step is not marked 'now' or opened", !r.includes("morning"), r);
  await h.browser.close();
  // a session picked by hand just before midnight stays picked after midnight
  h = await open({ tz: "Europe/London", now: "2026-12-16T23:58:00", hash: "#train" });
  await h.ev(`(week = 1, day = "D1", render())`); await h.page.clock.fastForward(5 * 60000); await h.page.waitForTimeout(300);
  r = await h.ev(`[week, day]`);
  check("a session picked by hand at 23:58 is still open after midnight", r[0] === 1 && r[1] === "D1", r);
  await h.browser.close();

  // 11. A rest timer running when the phone was put away for 16 days
  h = await open({ tz: "Europe/London", now: "2026-12-14T09:00:00", hash: "#train" });
  await h.ev(`startRest(rows.find(x => x.week === week && x.day === day), 0)`); await away(h, 16 * 864e5);
  r = await h.ev(`document.getElementById("timer").className`);
  check("a rest that ended 16 days ago is closed when the app comes back, not left saying Go", !/\bon\b/.test(r), r);
  await h.browser.close();

  // 12. Setup left half done on 14 Dec with "start today" picked, finished on Wed 6 Jan
  h = await open({ tz: "Europe/London", now: "2027-01-06T09:00:00", token: true, settings: { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, ageOk: null }, ls: { "gl.onboarded": false, "gl.obDraft": { step: 14, name: "Sam", wdays: [0, 2, 4], start: "2026-12-14", goals: ["muscle"] } } });
  r = await h.ev(`ob && ob.start`);
  check("a start day picked weeks ago in a half-done setup moves to the next training day (Wed 6 Jan)", r === "2027-01-06", r);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
