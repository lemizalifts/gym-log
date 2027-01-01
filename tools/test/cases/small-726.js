// #726: under 18, or Hide weight and calories on
const { open, check } = require("../lib.js");
(async () => {
  const run = async (set, n, hide) => { const h = await open({ now: "2026-12-23T09:00:00", hash: "#me", token: true, settings: { source: "None", ...set } }); await h.ev("meApiLoad().then(() => 1)"); await h.page.waitForSelector("#mecard");
    await h.page.evaluate(() => document.querySelector("[data-ms=patch] > summary").click()); await h.page.waitForSelector(".pnotes .pnday", { state: "attached" }); const t = await h.ev(`[...document.querySelectorAll(".pnotes li")].map(l => l.textContent)`), bad = t.filter(x => /calorie|kcal|weigh-in|weigh yourself|body weight|\bBMI\b|caffeine|creatine|alcohol|lose fat|\bfood\b|height and weight|weight class|body measure|\btape\b/i.test(x));
    check(`${n}: ${hide ? "no" : "CONTROL all"} notes on weight, food and alcohol`, hide ? !bad.length && t.length > 100 : bad.length > 10, [t.length, bad.slice(0, 3)]); check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
  await Promise.all([run({ age: "15", dob: "2011-06-01", calm: false, ageOk: { band: "teen", guardian: true } }, "15 years old who shows weight and calories", true), run({ age: "15", dob: "2011-06-01", ageOk: { band: "teen", guardian: true } }, "15 years old", true), run({ age: "30", calm: true }, "an adult with Hide weight and calories", true), run({ age: "30" }, "an adult", false)]);
})();

