/* Data that lasts for years, part 1 (P1: no lost or wrong data).
   A. A tab that is full. Google refuses a write to a row its grid does not have. Cardio session 1,000 met that, and the
      refused write then held every later change (sets too) on the phone. Machines has 200 rows in the template.
   B. A day the Daily tab has no row for. After the last day of the block (and more than 4 days before week 1), Today
      opened the nearest row, so today's weight went into another day's row, and the next day wrote over it.
   Uses the sheet kept in memory (tools/test/years.js): it reads, writes and refuses like Google. */
const { open, check, logSet } = require("../lib.js"), Y = require("../years.js");
const wait = (h, ms) => h.page.waitForTimeout(ms);
const banner = h => h.page.evaluate(() => document.getElementById("banner").innerText.replace(/\s+/g, " ").trim());
const saveCardio = (h, min) => h.page.evaluate(async min => { const m = document.getElementById("cdMin"); m.value = String(min); m.dispatchEvent(new Event("input", { bubbles: true }));
  [...document.querySelectorAll("button")].find(x => /Save session/.test(x.textContent)).click(); await new Promise(r => setTimeout(r, 2500)); }, min);
const typeWeight = (h, v) => h.page.evaluate(async v => { const f = document.querySelector('.f[data-col="I"] input'); if (!f) return false; f.value = v; f.dispatchEvent(new Event("input", { bubbles: true })); f.dispatchEvent(new Event("change", { bubbles: true })); await new Promise(r => setTimeout(r, 1800)); return true; }, v);

(async () => {
  /* ---- A1: cardio session 1,000 and the changes after it ---- */
  { let S;
    const h = await open({ token: true, hash: "#plan/cardio", now: "2026-12-16T09:00:00", mut: D => { D.cardio = Y.years(D, { cardio: 999 }).cardio; S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000);
    check("A1 setup: 999 cardio sessions on the phone, the Cardio tab has 1,000 rows", await h.ev("D.cardio.length") === 999 && S.tabs.Cardio.rows === 1000);
    await saveCardio(h, 33);
    check("A1 session 1,000 is in the sheet (row 1001)", (S.get("Cardio!A1001:C1001")[0] || [])[2] === "33", S.get("Cardio!A1001:C1001"));
    check("A1 no change is left waiting and no 'not saved' message shows", await h.ev("queue.length") === 0 && !/not saved/i.test(await banner(h)), await banner(h));
    await h.page.evaluate(() => { location.hash = "#train"; }); await wait(h, 500);
    const i = await h.ev("rows.indexOf(dayRows(week, day)[0])"), r = await h.ev(`rows[${i}].r`);
    await logSet(h, i, 0, 9, 1, 50); await wait(h, 1500);
    check("A1 a set logged after it reaches the sheet", (S.get(`Log!I${r}:I${r}`)[0] || [])[0] === "9", S.get(`Log!H${r}:J${r}`));
    await h.ev("refresh(true)"); await wait(h, 2500);
    check("A1 after a full load the phone has all 1,000 sessions", await h.ev("D.cardio.length") === 1000, await h.ev("D.cardio.length"));
    await h.page.evaluate(() => { location.hash = "#plan/cardio"; }); await wait(h, 600);
    await saveCardio(h, 44);
    check("A1 session 1,001 goes to its own row and does not write over session 1,000", (S.get("Cardio!A1001:C1001")[0] || [])[2] === "33" && (S.get("Cardio!A1002:C1002")[0] || [])[2] === "44", [S.get("Cardio!A1001:C1001"), S.get("Cardio!A1002:C1002")]);
    check("A1 no page errors", !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close(); }

  /* ---- A2: machine 200 (the template's Machines tab has 200 rows) ---- */
  { let S;
    const h = await open({ token: true, hash: "#train", now: "2026-12-16T09:00:00", mut: D => { D.mach = Array.from({ length: 199 }, (_, k) => ["Made-up machine " + (k + 1), "1", "", "2.5"]); S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000);
    check("A2 setup: rows 2 to 200 of Machines are taken, the tab has 200 rows", await h.ev("D.mach.length") === 199 && S.tabs.Machines.rows === 200);
    await h.ev(`saveMach("Made-up machine 200", { 3: "5" })`); await wait(h, 2000);
    check("A2 machine 200 is in the sheet (row 201)", (S.get("Machines!A201:D201")[0] || [])[0] === "Made-up machine 200", S.get("Machines!A201:D201"));
    check("A2 no change is left waiting", await h.ev("queue.length") === 0, await banner(h));
    await h.ev("refresh(true)"); await wait(h, 2500);
    check("A2 after a full load the phone still has machine 200", await h.ev(`D.mach.some(v => v && v[0] === "Made-up machine 200")`));
    await h.browser.close(); }

  /* ---- A3 (review): the signal drops while the app asks for the tab's size; the write must still get its rows later ---- */
  { let S, drop = 0;
    const h = await open({ token: true, hash: "#train", now: "2026-12-16T09:00:00", mut: D => { D.mach = Array.from({ length: 199 }, (_, k) => ["Made-up machine " + (k + 1), "1", "", "2.5"]); S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000);
    S.fail = q => q.method === "GET" && /^\/v4\/spreadsheets\/x$/.test(q.path) && drop++ < 1 ? "abort" : undefined;   // the first size read fails
    await h.ev(`saveMach("Made-up machine 200", { 3: "5" })`); await wait(h, 1500);
    await h.ev("flush()"); await wait(h, 1500);
    check("A3 after one failed size read, the next try adds the rows and saves machine 200", (S.get("Machines!A201:A201")[0] || [])[0] === "Made-up machine 200" && await h.ev("queue.length") === 0, [drop, await banner(h)]);
    await h.browser.close(); }

  /* ---- B0 (review): a value typed on one day is saved to that day when the page leaves it within half a second ---- */
  { let S;
    const h = await open({ token: true, hash: "#today", now: "2027-06-08T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000);
    await h.page.evaluate(() => document.querySelector("[data-act=dprev]").click()); await wait(h, 300);
    await h.page.evaluate(() => { const d = document.querySelector('details[data-sec="morning"]'); if (d) d.open = true; const f = document.querySelector('.f[data-col="I"] input'); f.value = "81.4"; f.dispatchEvent(new Event("input", { bubbles: true })); f.dispatchEvent(new Event("change", { bubbles: true })); document.querySelector("[data-act=dtoday]").click(); });
    await wait(h, 2000);
    check("B0 the weight is in the row of the day it was typed on (30 May), not in the first row", (S.get("Daily!I177:I177")[0] || [])[0] === "81.4" && !(S.get("Daily!I6:I6")[0] || [])[0], [S.get("Daily!I177:I177"), S.get("Daily!I6:I6")]);
    await h.browser.close(); }

  /* ---- B1: a day after the block's last Daily row (the seed block ends on Sun 30 May 2027) ---- */
  { let S;
    const h = await open({ token: true, hash: "#today", now: "2027-06-08T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000);
    const last = await h.ev("D.daily.length - 1"), top = await h.page.evaluate(() => document.getElementById("top").innerText.replace(/\s+/g, " "));
    check("B1 setup: today has no row (index past the last Daily row)", await h.ev("dailyIndexFor(today0())") > last);
    check("B1 the page names today's own date, not the block's last day", /8 Jun/.test(top) && !/30 May/.test(top), top);
    const typed = await typeWeight(h, "81.4");
    check("B1 the last day's row holds no weight from today", !(S.get("Daily!I177:I177")[0] || [])[0] && !(await h.ev(`(D.daily[${last}] || [])[8] || ""`)), [typed, S.get("Daily!I177:I177")]);
    const txt = await h.page.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
    check("B1 the page says the days of this block have ended and offers the next block", /block is over/i.test(txt) && /30 May/.test(txt) && !!(await h.page.evaluate(() => !!document.querySelector('#view a[href="#plan/build"]'))), txt.slice(0, 260));
    // the last days of the block can still be opened and edited
    await h.page.evaluate(() => document.querySelector("[data-act=dprev]").click()); await wait(h, 400);
    check("B1 Previous day opens the block's last day", await h.ev("tDay") === last && /30 May/i.test(await h.page.evaluate(() => document.getElementById("top").innerText)));
    check("B1 no page errors", !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close(); }

  /* ---- B2: more than 4 days before week 1 (week 1 starts Mon 14 Dec 2026; the first Daily row is Thu 10 Dec) ---- */
  { let S;
    const h = await open({ token: true, hash: "#today", now: "2026-12-08T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000);
    const top = await h.page.evaluate(() => document.getElementById("top").innerText.replace(/\s+/g, " "));
    check("B2 setup: today is before the first Daily row", await h.ev("dailyIndexFor(today0())") < 0);
    check("B2 the page names today's own date, not the first row's day", /8 Dec/.test(top) && !/10 Dec/.test(top), top);
    const typed = await typeWeight(h, "80.2");
    check("B2 the first row holds no weight from today", !(S.get("Daily!I6:I6")[0] || [])[0] && !(await h.ev(`(D.daily[0] || [])[8] || ""`)), [typed, S.get("Daily!I6:I6")]);
    const txt = await h.page.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
    check("B2 the page says when day tracking starts", /10 Dec/.test(txt) && /14 Dec/.test(txt), txt.slice(0, 260));
    await h.browser.close(); }

  /* ---- B3: a day inside the block is as before ---- */
  { let S;
    const h = await open({ token: true, hash: "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000);
    const i = await h.ev("dailyIndexFor(today0())");
    await h.page.evaluate(() => { const d = document.querySelector('details[data-sec="morning"]'); if (d) d.open = true; });
    const typed = await typeWeight(h, "80.9");
    check("B3 a weight typed on a day inside the block goes to that day's row", typed && (S.get(`Daily!I${6 + i}:I${6 + i}`)[0] || [])[0] === "80.9", [typed, i, S.get(`Daily!I${6 + i}:I${6 + i}`)]);
    await h.browser.close(); }
})();
