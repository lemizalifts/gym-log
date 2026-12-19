/* RW78: Held tag with a zzz icon on the load box when R6 holds the load. RW80: profile card on You, with no level. */
const { open, check } = require("../lib.js");
const ci = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const lift = D => { const v = D.log.find(r => r[0] === "1" && r[26] === "Leg press (feet low)"); while (v.length < 32) v.push(""); v[7] = "100"; [8, 10, 12].forEach(k => { v[k] = "15"; v[k + 1] = "0"; }); for (let k = 29; k < 32; k++) v[k] = "100"; };
const run = async sleep => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, mut: D => { lift(D); const I = 11; for (let k = 0; k <= I; k++) { const row = D.daily[k] = D.daily[k] || []; while (row.length < 60) row.push(""); row[ci("AC")] = String(sleep(k, I)); } } });
  await h.ev(`curEx = slideIx(dayRows(week, day), dayRows(week, day).find(y => y.plain === "Leg press (feet low)")); render()`); await h.page.waitForTimeout(400);
  const r = await h.page.evaluate(() => { const t = document.querySelector(".load.held .heldtag"); return { tags: document.querySelectorAll(".heldtag").length, text: t ? t.textContent.trim() : "", zzz: t ? t.querySelectorAll("svg path").length : 0, title: t ? t.title : "", inBox: !!t && t.parentNode.classList.contains("load"), sx: document.documentElement.scrollWidth <= innerWidth }; });
  r.errs = h.errs.slice(0, 3); await h.browser.close(); return r; };
(async () => {
  let a = await run((k, I) => k === I ? 7.5 : k > I - 7 ? 5.2 : 7.5);
  check("RW78: short sleep week shows one Held tag on the load box", a.tags >= 1 && a.text === "Held" && a.inBox, a);
  check("RW78: the tag has the zzz icon and gives the reason", a.zzz === 3 && /sleep averaged 5.5 h/.test(a.title), a.title);
  check("RW78: no sideways scroll, no page errors", a.sx && !a.errs.length, a.errs);
  a = await run(() => 7.5);
  check("RW78: normal sleep shows no Held tag", a.tags === 0, a.tags);
  const h = await open({ hash: "#me", token: true }); await h.page.waitForTimeout(900);
  const m = await h.page.evaluate(() => { const c = document.getElementById("mecard"); return c ? { first: document.querySelector("#view > :not([hidden])") === c, name: c.querySelector("h2").textContent, since: c.querySelector(".sub").textContent, labels: [...c.querySelectorAll(".kpi .l")].map(e => e.textContent), text: c.textContent } : null; });
  check("RW80: the profile card is the first thing on You", m && m.first && m.name.length > 0, m);
  check("RW80: it shows three counts and no level", m && m.labels.join("|") === "Sessions|Full weeks in a row|Bests this block" && !/level/i.test(m.text), m && m.labels);
  check("RW80: it says since when, with a month and a year", m && /^Training with Gym Nut since [A-Z][a-z]+ \d{4}$/.test(m.since), m && m.since);
  await h.page.fill("#meQ", "height"); await h.page.waitForTimeout(400);
  check("RW80: a settings search hides the card", await h.page.evaluate(() => document.getElementById("mecard").hidden));
  check("RW80: no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
