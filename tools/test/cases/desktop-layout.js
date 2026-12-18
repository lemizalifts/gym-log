/* PC layout (1.134.0): html.dsk only on a wide screen with a mouse; side bar with sub-pages; picked page layouts.
   The phone (390 wide) must get none of it. */
const { open, check } = require("../lib");
const mut = D => { D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3) { while (r.length < 47) r.push(""); r[7] = "50"; [[10, 2], [9, 1], [8, 1]].slice(0, +r[3] || 3).forEach(([a, b], k) => { r[8 + 2 * k] = String(a); r[9 + 2 * k] = String(b); r[29 + k] = "50"; }); } }); };
(async () => {
  const h = await open({ hash: "#today", now: "2027-01-06T09:00:00", mut, token: true });
  const st = () => h.page.evaluate(() => ({ dsk: document.documentElement.classList.contains("dsk"), side: !!document.getElementById("side"), tabs: getComputedStyle(document.getElementById("tabs")).display }));
  let s = await st();
  check("phone: no PC layer", !s.dsk && !s.side && s.tabs !== "none", s);
  await h.page.setViewportSize({ width: 1440, height: 900 }); await h.page.waitForTimeout(300);
  s = await st();
  check("PC: layer on, side bar shown, tab bar hidden", s.dsk && s.side && s.tabs === "none", s);
  const subs = await h.page.evaluate(() => [...document.querySelectorAll("#side .svs a")].map(a => a.textContent));
  check("Today: side bar lists the check-in sections", subs.length >= 2, subs);
  const open3 = await h.page.evaluate(() => [...document.querySelectorAll("#view>details.sec")].filter(d => d.open).length);
  check("Today: sections open side by side", open3 >= 2, open3);
  const go = async hash => { await h.page.evaluate(x => { location.hash = x; }, hash); await h.page.waitForTimeout(350); };
  await go("#train");
  const tr = await h.page.evaluate(() => ({ list: document.querySelectorAll("#view>.tside button").length, info: !!document.querySelector("#view>.tinfo"), cur: document.querySelectorAll(".deck>.cur").length, days: document.querySelectorAll("#side .svs a").length }));
  check("Train: list, one card, details panel, days in the side bar", tr.list > 1 && tr.info && tr.cur === 1 && tr.days >= 6, tr);
  await h.page.evaluate(() => document.querySelectorAll("#view>.tside button")[2].click()); await h.page.waitForTimeout(200);
  const cur2 = await h.page.evaluate(() => [...document.querySelector(".deck").children].findIndex(c => c.classList.contains("cur")));
  check("Train: a click in the list shows that card", cur2 === 2, cur2);
  await go("#progress");
  check("Progress: overview layout", await h.page.evaluate(() => document.documentElement.dataset.s === "overview" && getComputedStyle(document.getElementById("view")).display === "grid"));
  for (const p of ["strength", "pl", "body", "review"]) { await go("#progress/" + p); check("Progress/" + p + ": side bar marks it", await h.page.evaluate(x => document.querySelector("#side a.sv.on")?.getAttribute("href") === "#progress/" + x, p)); }
  await go("#plan/week");
  const wk = await h.page.evaluate(() => ({ dwk: document.querySelectorAll("#view>.dwk").length, vol: document.querySelectorAll(".dvol>div").length }));
  check("Plan week: today's table and sets per muscle", wk.dwk === 2 && wk.vol >= 4, wk);
  await go("#plan/program");
  const pg = await h.page.evaluate(() => ({ days: document.querySelectorAll(".pgday").length, open: document.querySelectorAll(".pgday:not(.shut)").length, today: document.querySelectorAll(".pgday.today:not(.shut)").length }));
  check("Program: one table per day, only today open", pg.days === 6 && pg.open === 1 && pg.today === 1, pg);
  await h.page.evaluate(() => document.querySelector(".pgday.shut [data-pgtog]").click()); await h.page.waitForTimeout(100);
  check("Program: a click opens a closed day", await h.page.evaluate(() => document.querySelectorAll(".pgday:not(.shut)").length === 2));
  for (const p of ["machines", "cardio", "build"]) { await go("#plan/" + p); check("Plan/" + p + ": renders", await h.page.evaluate(() => document.getElementById("view").children.length > 0)); }
  await go("#me");
  const me = await h.page.evaluate(() => ({ side: document.querySelectorAll("#side .svs a").length, open: [...document.querySelectorAll("#view>details.msec")].filter(d => d.open).length }));
  check("Me: sections listed in the side bar, one section open", me.side >= 10 && me.open === 1, me);
  await go("#me/targets");
  check("Me: a sub-page link opens that section", await h.page.evaluate(() => document.getElementById("ms-targets")?.open && document.querySelectorAll("#view>details.msec[open]").length === 1));
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(300);
  s = await st();
  check("back to phone width: layer off again", !s.dsk && !s.side && s.tabs !== "none", s);
  check("no page errors", h.errs.length === 0, h.errs.slice(0, 3));
  await h.browser.close();
})();
