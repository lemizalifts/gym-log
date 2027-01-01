// #719: under 18, or Hide weight and calories on
const { open, check } = require("../lib.js");
(async () => {
  const run = async (set, n, hide) => { const h = await open({ now: "2026-12-23T09:00:00", hash: "#me", token: true, settings: { source: "None", ...set } }); await h.ev("meApiLoad().then(() => 1)"); await h.page.waitForSelector("#mecard");
    const b = await h.ev(`badges().filter(b => /kg lift$/.test(b[1])).length`); check(`${n}: ${hide ? "no" : "six"} badges for a heavier load`, b === (hide ? 0 : 6), b);
    check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
  await Promise.all([run({ age: "15", dob: "2011-06-01", calm: false, ageOk: { band: "teen", guardian: true } }, "15 years old who shows weight and calories", true), run({ age: "15", dob: "2011-06-01", ageOk: { band: "teen", guardian: true } }, "15 years old", true), run({ age: "30", calm: true }, "an adult with Hide weight and calories", true), run({ age: "30" }, "an adult", false)]);
})();

