// FR14 (AF150, picked 22 Dec): one folded line in the Rest day card on Today; a tap on the minutes logs a normal Cardio row.
const { open, check } = require("../lib.js");
const has = h => h.ev(`!!document.querySelector(".plancard .ptlight")`);
(async () => {
  let h = await open({ now: "2027-01-10T10:00:00", token: true, sheet: true, hash: "#today" });
  await h.page.waitForSelector(".ptlight", { timeout: 8000 });
  check("a rest day has the line, folded, last in the Rest day card", await h.ev(`(() => { const d = document.querySelector(".ptlight"); return !d.open && d.parentElement.matches(".plancard") && d === d.parentElement.lastElementChild; })()`));
  const n0 = await h.ev(`(D.cardio || []).filter(r => r && r[0]).length`);
  await h.page.click(".ptlight summary"); await h.page.waitForTimeout(100);
  check("a tap opens the list", await h.ev(`document.querySelector(".ptlight").open`));
  await h.ev(`render(); 1`); check("a redraw keeps it open", await h.ev(`document.querySelector(".ptlight").open`));
  const lit = await h.ev(`(async () => { const b = document.querySelectorAll(".ptlr")[0].querySelector("[data-m='30']"), c = () => getComputedStyle(b).backgroundColor, c0 = c(); b.click(); b.click(); await new Promise(r => setTimeout(r)); return [c0, c()]; })()`);
  check("the tapped button changes colour at once", lit[1] && lit[0] !== lit[1], lit);
  await h.page.waitForFunction(() => /logged/.test(document.getElementById("banner").textContent), null, { timeout: 9000 });
  const r = await h.ev(`(D.cardio || []).filter(r => r && r[0])`);
  check("two fast taps log one row: easy walk, 30 min, today", r.length === n0 + 1 && r[n0].slice(0, 5).join() === "2027-01-10,Other,30,easy,Walk", r);
  await h.page.waitForTimeout(1200);
  const s = await h.sheet.read("Cardio!A1:K20");
  check("the row is in the sheet", JSON.stringify(s).includes("Walk"), s);
  check("Today shows the minutes and the list is folded again", await h.ev(`/30 min done/.test(document.querySelector(".plancard").innerText) && !document.querySelector(".ptlight").open`), await h.ev(`document.querySelector(".plancard").innerText`));
  await h.ev(`settings.ill = { from: isoDay(today0()), kind: "ill" }; render(); 1`);
  check("not shown while ill", !(await has(h)), await h.ev(`JSON.stringify(illState())`));
  await h.ev(`settings.ill = null; tDay--; render(); 1`);
  check("not shown on another day", !(await has(h)));
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
  h = await open({ now: "2027-01-06T10:00:00", token: true, hash: "#today" }); await h.page.waitForTimeout(800);
  check("not shown on a training day", !(await has(h)));
  await h.ev(`settings.rvMiss = { [planFor(today0()).week + "|" + planFor(today0()).code]: "skip" }; render(); 1`); await h.page.waitForSelector(".ptlight", { timeout: 5000 }).catch(() => {});
  check("shown when today's session is skipped", await has(h)); await h.browser.close();
  h = await open({ now: "2027-01-10T10:00:00", token: true, mode: "offline", hash: "#today" }); await h.page.waitForSelector(".ptlight");
  await h.page.context().setOffline(true); await h.ev(`ttLoad().then(() => 1)`).catch(() => {});
  await h.ev(`D.cardio = D.cardio || []; document.querySelector(".ptlr button").click(); 1`); await h.page.waitForTimeout(1500);
  check("no signal: the row waits on the phone", await h.ev(`(D.cardio || []).some(r => r && r[4] === "Walk") && queue.some(q => JSON.stringify(q).includes("Walk"))`), await h.ev(`[D.cardio, document.getElementById("banner").innerText, !!ttApi]`)); await h.browser.close();
  for (const [vp, theme] of [[[320, 640], "light"], [[390, 844], "dark"], [[1440, 900], "light"]]) {
    h = await open({ now: "2027-01-10T10:00:00", token: true, hash: "#today", vp, settings: { theme } }); await h.page.waitForSelector(".ptlight");
    await h.page.click(".ptlight summary"); await h.page.waitForTimeout(150);
    const bad = await h.ev(`(() => { const R = document.querySelector(".plancard").getBoundingClientRect().right; return [[...document.querySelectorAll(".ptlight *")].filter(e => e.getBoundingClientRect().right > R).length, [...document.querySelectorAll(".ptlr button")].some(b => b.offsetWidth < 44 || b.offsetHeight < 44) || [...document.querySelectorAll(".ptlr b")].some(b => b.scrollWidth > b.offsetWidth), document.documentElement.scrollWidth - innerWidth]; })()`);
    check(vp[0] + " px: fits the card, 44 px buttons, no sideways scroll", !bad[0] && !bad[1] && bad[2] <= 0, bad);
    if (process.env.SHOT) { await h.ev(`document.querySelector(".plancard").scrollIntoView({block:"center"})`); await h.page.screenshot({ path: process.env.SHOT + "/rest-" + vp[0] + ".png" }); }
    await h.browser.close();
  }
})();
