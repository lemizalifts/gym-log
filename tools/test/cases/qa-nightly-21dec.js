/* Nightly QA issues fixed 21 Dec: #266 calm mode hides body measuring and photos, #268 an empty Sunday review is one
   sentence with no buttons, #270 the setup wordmark is read as one image, #274 Plan opens on the week of today (not a week
   picked before the start date, not intro days a new plan does not have), #275 Program day counter and day line contrast. */
const { open, check } = require("../lib.js");
const LS = { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.privacySeen": "2099-01-01" };
(async () => {
  // #266: calm mode on Progress > Body
  let h = await open({ hash: "#progress/body", now: "2026-12-20T10:00:00", ls: LS, settings: { calm: true } }); await h.page.waitForTimeout(800);
  const calm = await h.page.evaluate(() => [...document.querySelectorAll("#view h2")].map(e => e.textContent.trim()));
  check("#266 calm mode: no Body weight, Measurements or Progress photos card", !calm.some(t => /^(Body weight|Measurements|Progress photos)$/.test(t)), calm);
  await h.ev(`settings.calm = false; render(); 1`); await h.page.waitForTimeout(500);
  const off = await h.page.evaluate(() => [...document.querySelectorAll("#view h2")].map(e => e.textContent.trim()));
  check("#266 calm mode off: Progress photos card is back", off.includes("Progress photos"), off);
  check("no page errors (Body)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // #268: week 1 with no suggestion, index or decision
  h = await open({ hash: "#progress/review", now: "2026-12-20T10:00:00", ls: LS }); await h.page.waitForTimeout(800);
  await h.ev(`D.review[1] = []; pWeek = 1; render(); 1`); await h.page.waitForTimeout(400);
  const e = await h.page.evaluate(() => ({ dec: document.querySelectorAll("#view .dec button").length, txt: (document.querySelector("#view .card")?.innerText || "").slice(0, 300) }));
  check("#268 empty week: one sentence and no ADD / HOLD / CUT / DELOAD buttons", e.dec === 0 && /No suggestions for week 1 yet/.test(e.txt), e);
  await h.ev(`D.review[1] = []; D.review[1][colIdx(RV_SLOTS[0].sug)] = "ADD"; render(); 1`); await h.page.waitForTimeout(400);
  check("#268 a suggestion brings the buttons back", await h.page.evaluate(() => document.querySelectorAll("#view .dec button").length >= 4));
  check("no page errors (Review)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // #274: Plan opened before the start date keeps no stale week; a plan with no logged intro starts at week 1
  h = await open({ hash: "#plan", now: "2026-12-12T10:00:00", ls: LS }); await h.page.waitForTimeout(800);
  const pre = await h.ev(`({ w: planWeek, intro: rows.some(y => y.week === 0 && loggedSets(y)) })`);
  check("#274 before the start, a plan with no logged intro opens on week 1", pre.intro || pre.w === 1, pre);
  await h.page.clock.setSystemTime(new Date("2026-12-15T10:00:00")); await h.ev(`render(); 1`); await h.page.waitForTimeout(400);
  check("#274 the next day Plan opens on the week of today", await h.ev(`planWeek === planFor(today0()).week`), await h.ev(`planWeek`));
  await h.ev(`planWeek = 3; render(); 1`); await h.page.waitForTimeout(200);
  check("#274 a week picked today stays picked", await h.ev(`planWeek`) === 3);
  // #275: day counter and day line reach 4.5:1 on the default light theme
  await h.page.evaluate(() => location.hash = "#plan/program"); await h.page.waitForTimeout(600);
  const cr = await h.page.evaluate(() => {
    const L = c => { const k = /^color\(srgb/.test(c) ? 1 : 255, m = c.replace(/^color\(srgb/, "").match(/[\d.]+/g).map(Number), f = v => (v /= k) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(m[0]) + 0.7152 * f(m[1]) + 0.0722 * f(m[2]); };
    const blend = (c, bg) => { const k = /^color\(srgb/.test(c) ? 1 : 255, m = c.replace(/^color\(srgb/, "").match(/[\d.]+/g).map(Number), al = m.length > 3 ? m[3] : 1, g = bg.match(/[\d.]+/g).map(Number);
      return "rgb(" + [0, 1, 2].map(i => m[i] / k * 255 * al + g[i] * (1 - al)).join(",") + ")"; };   // a see-through colour as it shows on the card
    const ratio = (a, b) => { a = blend(a, b); const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const c = document.querySelector(".dkc"); if (!c) return null; const bg = getComputedStyle(c).backgroundColor;
    const probe = el => { const d = document.createElement("i"); d.style.color = getComputedStyle(el).color; document.body.append(d); const v = getComputedStyle(d).color; d.remove(); return v; };
    return { dkn: +ratio(probe(c.querySelector(".dkn")), bg).toFixed(2), dks: +ratio(probe(c.querySelector(".dks")), bg).toFixed(2), bg };
  });
  check("#275 day counter and day line reach 4.5:1", cr && cr.dkn >= 4.5 && cr.dks >= 4.5, cr);
  check("no page errors (Plan)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // #270: the setup wordmark has a role, so its label is read
  h = await open({ hash: "#today", now: "2026-12-12T10:00:00", ls: Object.assign({ "gl.onboarded": false }, LS) }); await h.page.waitForTimeout(900);
  const wm = await h.page.evaluate(() => { const e = document.querySelector(".wordmark.obwm"); return e && { role: e.getAttribute("role"), label: e.getAttribute("aria-label") }; });
  check("#270 the setup wordmark is role=img with its label", wm && wm.role === "img" && /Gym Nut/.test(wm.label), wm);
  await h.browser.close();
})();
