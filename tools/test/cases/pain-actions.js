/* R11: a pain score on a lift changes the training only. 3-5 = offer a lower load. 6+ = stop this lift, swap while no set is logged. */
const { open, check } = require("../lib.js");
const lift = D => { const v = D.log.find(r => r[0] === "1" && r[26] === "Leg press (feet low)"); while (v.length < 32) v.push(""); v[7] = "100"; };
const setPain = (h, v) => h.page.evaluate(v => { const c = document.querySelector(".card[data-i]:not([hidden])") || document.querySelector(".card[data-i]"); const b = c.querySelector(`[data-a=pv][data-v="${v}"]`); b.click(); }, v);
(async () => {
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, mut: lift });
  await h.ev(`week = 1; curEx = slideIx(dayRows(week, day), dayRows(week, day).find(y => y.plain === "Leg press (feet low)")); render()`); await h.page.waitForTimeout(300);
  const card = () => h.page.evaluate(() => { const i = [...document.querySelectorAll(".card[data-i]")].find(c => /Leg press/i.test(c.innerText)); return { bump: [...i.querySelectorAll(".bump")].map(b => b.innerText.replace(/\s+/g, " ")), load: i.querySelector("[data-a=load]").value, swap: !!i.querySelector("[data-a=painswap]") }; });
  const press = v => h.page.evaluate(v => { const i = [...document.querySelectorAll(".card[data-i]")].find(c => /Leg press/i.test(c.innerText)); i.querySelector(`[data-a=pv][data-v="${v}"]`).click(); }, v);
  await h.page.evaluate(() => { const i = [...document.querySelectorAll(".card[data-i]")].find(c => /Leg press/i.test(c.innerText)); const l = i.querySelector("[data-a=load]"); l.value = "100"; l.dispatchEvent(new Event("input", { bubbles: true })); });
  await press(2); await h.page.waitForTimeout(200); let c = await card(); check("pain 2: no change offered", !c.bump.some(t => /Pain/.test(t)), c.bump);
  await press(4); await h.page.waitForTimeout(200); c = await card(); check("pain 4: a lower load is offered", c.bump.some(t => /Pain 4\/10\. Lower the load, keep it, or swap\./.test(t) && /use 85/i.test(t)), c.bump);
  await h.page.evaluate(() => { const i = [...document.querySelectorAll(".card[data-i]")].find(c => /Leg press/i.test(c.innerText)); i.querySelector("[data-a=bump]").click(); }); await h.page.waitForTimeout(200);
  c = await card(); check("one tap sets the lower load", +c.load === 85 && !c.bump.some(t => /Pain/.test(t)), c);
  await press(7); await h.page.waitForTimeout(200); c = await card(); check("pain 7: stop this lift, swap offered", c.bump.some(t => /Pain 7\/10\. Stop this lift for today\./.test(t)) && c.swap, c.bump);
  check("no health words", !/doctor|GP|injur|medical|physio/i.test(c.bump.join(" ")), c.bump);
  await press(0); await h.page.waitForTimeout(200); c = await card(); check("flag removed: the line goes", !c.bump.some(t => /Pain/.test(t)), c.bump);
  const fl = await h.ev(`rows.find(y => y.week === 1 && y.plain === "Leg press (feet low)").flag`); check("the flag is cleared in the row", !/P\d/.test(fl), fl);
  await press(8); await h.page.waitForTimeout(200); await h.page.evaluate(() => document.querySelector("[data-a=painswap]").click()); await h.page.waitForTimeout(300);
  const pk = await h.page.evaluate(() => { return /Same muscles first/i.test(document.body.innerText); }); check("swap opens the exercise picker", pk);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
})();
