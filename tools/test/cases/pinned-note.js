/* B3: one pinned note per machine (Machines column N) that stays on the card. */
const { open, check } = require("../lib.js");
const LIFT = "Leg press (feet low)";
const card = h => h.page.evaluate(L => { const c = [...document.querySelectorAll(".card[data-i]")].find(c => c.innerText.includes("Leg press") || /leg press/i.test(c.innerText)); const m = c && c.querySelector(".mach"); return { mach: m ? m.innerText.replace(/\s+/g, " ") : null, pin: c && c.querySelector(".pinnote") ? c.querySelector(".pinnote").innerText.replace(/\s+/g, " ") : "", edit: !!(c && c.querySelector(".setupedit")), max: c && c.querySelector("[data-sf=pin]") ? c.querySelector("[data-sf=pin]").maxLength : null }; }, LIFT);
const clickIn = (h, sel) => h.page.evaluate(sel => { const c = [...document.querySelectorAll(".card[data-i]")].find(c => /leg press/i.test(c.innerText)); c.querySelector(sel).click(); }, sel);
const show = h => h.ev(`week = 1; curEx = slideIx(dayRows(week, day), dayRows(week, day).find(y => y.plain === "${LIFT}")); render()`);
(async () => {
  let h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true });
  await show(h); await h.page.waitForTimeout(300);
  let c = await card(h); check("the card has a way to add it", /Add (setup|note)/i.test(c.mach || ""), c);
  await clickIn(h, "[data-a=setupedit]"); await h.page.waitForTimeout(200); c = await card(h); check("the box has a pinned note field of 40 characters", c.edit && c.max === 40, c);
  await h.page.evaluate(() => { const c = [...document.querySelectorAll(".card[data-i]")].find(c => /leg press/i.test(c.innerText)); c.querySelector("[data-sf=pin]").value = "Use straps, feet at the top edge"; c.querySelector("[data-a=setupsave]").click(); });
  await h.page.waitForTimeout(1500); c = await card(h); check("the note shows on the card", /Note Use straps, feet at the top edge/i.test(c.pin), c);
  const w = h.writes.map(x => JSON.stringify(x)).filter(t => /Machines!A\d+:N\d+/.test(t)); check("it is written to Machines column N", w.length > 0 && /Use straps, feet at the top edge/.test(w[w.length - 1]), w.slice(-1).map(t => t.slice(0, 260)));
  check("machOf reads it back", await h.ev(`machOf(mk(rows.find(y => y.week === 1 && y.plain === "${LIFT}"))).pin`) === "Use straps, feet at the top edge");
  await h.ev(`week = 3; curEx = slideIx(dayRows(week, day), dayRows(week, day).find(y => y.plain === "${LIFT}")); render()`); await h.page.waitForTimeout(300);
  c = await card(h); check("it stays on the card in a later week", /Use straps/.test(c.pin), c);
  await clickIn(h, "[data-a=setupedit]"); await h.page.waitForTimeout(200);
  await h.page.evaluate(() => { const c = [...document.querySelectorAll(".card[data-i]")].find(c => /leg press/i.test(c.innerText)); c.querySelector("[data-sf=pin]").value = ""; c.querySelector("[data-a=setupsave]").click(); });
  await h.page.waitForTimeout(400); c = await card(h); check("an empty field clears it", c.pin === "", c);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  // a sheet that already holds a note in column N
  h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, mut: D => { D.mach = D.mach || []; const r = [LIFT, 1, "", "", "", "", "", "", "", "", "", "", "", "Slow on the way down"]; const i = D.mach.findIndex(v => v && v[0] === LIFT); if (i >= 0) { while (D.mach[i].length < 14) D.mach[i].push(""); D.mach[i][13] = r[13]; } else D.mach.push(r); } });
  await show(h); await h.page.waitForTimeout(300); c = await card(h); check("a note from the sheet shows", /Slow on the way down/.test(c.pin), c); await h.browser.close();
})();
