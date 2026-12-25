// Kyle's friend, 22 Dec: "today I'm doing legs instead of back". A session trained on another day than its planned day must
// stay open until it is finished, count as done today, follow today's check-in, and put every set on its own Log row.
const { open, check, logSet } = require("../lib.js"), F = require("../fakesheet.js"), fs = require("fs"), path = require("path");
const seed = () => JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seed.json")));
const NOW = "2026-12-15T18:00:00";   // Tue of week 1; D1 = Mon, D2 = Tue, D4 = Thu
const go = async (h, d) => { await h.ev(`week = 1; day = "${d}"; curEx = 0; location.hash = "#train"; render(); 1`); await h.page.waitForTimeout(300); };
const idx = (h, d, k) => h.ev(`rows.indexOf(dayRows(1, "${d}")[${k}])`);
const wait = async (h, code, ms = 12000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await h.ev(code)) return true; await h.page.waitForTimeout(150); } return false; };
(async () => {
  for (const [vp, tag] of [[[320, 640], "320"], [[1280, 800], "PC"]]) {
    const S = F.make(seed()), h = await open({ now: NOW, hash: "#train", token: true, google: S.handler, vp }), p = h.page;
    await go(h, "D1");
    const G = async i => (await h.ev(`String((D.daily[${i}] || [])[6] || "")`));
    const di = await h.ev("dailyIndexFor(today0())"); await h.ev(`D.daily[${di}][6] = ""; 1`);
    const before = JSON.stringify(S.tabs.Log.rows.map(r => r.slice(0, 4)));
    await logSet(h, await idx(h, "D1", 0), 0, 8, 2, 60); await p.waitForTimeout(1300);
    check(`${tag}: one set of Monday's session on Tuesday: the exercises stay, no "Session done"`, await p.evaluate(() => !!document.getElementById("deck") && !document.querySelector(".sdone")));
    check(`${tag}: it is not counted as finished`, !(await h.ev(`sessFinished(1, "D1")`)));
    check(`${tag}: the session clock runs`, await h.ev("!!moClk()"));
    check(`${tag}: Daily "Session done" of today holds D1`, (await G(di)) === "D1", await G(di));
    await p.reload(); await p.waitForFunction(() => typeof window.__ev === "function"); await p.waitForTimeout(900); await go(h, "D1");
    check(`${tag}: after a reload it is still open`, await p.evaluate(() => !!document.getElementById("deck") && !document.querySelector(".sdone")));
    // the rest of the session, then every set is on its own row and no other row changed
    const n = await h.ev(`dayRows(1, "D1").length`); let sent = 0;
    for (let e = 0; e < n; e++) { const sets = await h.ev(`dayRows(1, "D1")[${e}].sets`); for (let k = e ? 0 : 1; k < sets; k++) { await logSet(h, await idx(h, "D1", e), k, 8, 2, 60 + e); await p.waitForTimeout(250); await p.evaluate(() => document.querySelector("[data-a=oddyes]")?.click()); await p.waitForTimeout(60); sent++; } }
    check(`${tag}: all writes are sent`, await wait(h, "!queue.length && !saving?.size"), await h.ev("queue.length"));
    check(`${tag}: with every set saved, the slide to finish shows, as on the planned day`, await h.ev(`fkOn(1, "D1") && !document.querySelector(".sdone")`));
    const got = S.tabs.Log.rows.slice(1).filter(r => r[8]), miss = await h.ev(`dayRows(1, "D1").filter(x => loggedSets(x) < x.sets).map(x => x.plain)`);
    check(`${tag}: ${sent + 1} sets are on D1 rows of week 1 only`, !miss.length && got.length === n && got.every(r => String(r[0]) === "1" && r[1] === "D1"), { miss, rows: got.length, n });
    check(`${tag}: no Log row moved`, JSON.stringify(S.tabs.Log.rows.map(r => r.slice(0, 4))) === before);
    await h.ev("finishSess(); 1"); await p.waitForTimeout(400);
    check(`${tag}: Finish shows the done screen`, await p.evaluate(() => !!document.querySelector(".sdone")));
    check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // a second phone, and the day after: a session left half done on Tuesday is over on Wednesday
  const S = F.make(seed()); let h = await open({ now: NOW, hash: "#train", token: true, google: S.handler }); await go(h, "D1");
  await logSet(h, await idx(h, "D1", 0), 0, 8, 2, 60); await wait(h, "!queue.length"); await h.page.waitForTimeout(600); await h.browser.close();
  h = await open({ now: "2026-12-15T18:20:00", hash: "#train", token: true, google: S.handler }); await h.ev("loadAll()"); await go(h, "D1");
  check("second phone: the late session is still open", await h.ev(`dayRows(1, "D1").some(loggedSets) && !sessFinished(1, "D1")`)); await h.browser.close();
  h = await open({ now: "2026-12-16T09:00:00", hash: "#train", token: true, google: S.handler }); await h.ev("loadAll()"); await go(h, "D1");
  check("the day after: the half session is over, as before", await h.ev(`sessFinished(1, "D1")`)); await h.browser.close();
  // after midnight, inside the same training evening
  h = await open({ now: "2026-12-15T23:50:00", hash: "#train" }); await go(h, "D1"); await logSet(h, await idx(h, "D1", 0), 0, 8, 2, 60); await h.page.waitForTimeout(800);
  await h.page.clock.setFixedTime(new Date("2026-12-16T00:20:00")); await h.ev("lateC = { at: 0, h: 0 }; dayRoll(); render(); 1"); await h.page.waitForTimeout(300);
  check("past midnight: the late session stays open and on its own row", await h.ev(`week === 1 && day === "D1" && !sessFinished(1, "D1")`), await h.ev(`[week, day]`));
  await h.browser.close();
  // today's check-in: effort cap and soreness follow the session that is trained today
  h = await open({ now: NOW, hash: "#train", token: false }); await go(h, "D1");
  const cap0 = await h.ev(`(() => { const i = dailyIndexFor(today0()), r = D.daily[i]; while (r.length < 60) r.push(""); r[colIdx("AC")] = "3.5"; digest(); return [capToday(1, "D2"), capToday(1, "D1"), capToday(1, "D4")]; })()`);
  await go(h, "D1"); await logSet(h, await idx(h, "D1", 0), 0, 8, 2, 60); await h.page.waitForTimeout(700);
  const cap1 = await h.ev(`[capToday(1, "D1"), capToday(1, "D4")]`);
  check("a short night caps today's planned session, not a session of another day", cap0[0] === true && !cap0[1] && !cap0[2], cap0);
  check("once Monday's session is started today, the cap covers it, and Thursday's stays free", cap1[0] === true && !cap1[1], cap1);
  // clearing the only set takes the day mark away again
  const di = await h.ev("dailyIndexFor(today0())"), g1 = await h.ev(`D.daily[${di}][6]`);
  await h.ev(`(() => { const x = dayRows(1, "D1")[0]; x.s.forEach(z => { z.reps = ""; z.rir = ""; }); x.at = ""; unmarkSessionDone(); return 1; })()`);
  check("the only set cleared: the day mark goes too", g1 === "D1" && (await h.ev(`D.daily[${di}][6]`)) === "", g1);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
