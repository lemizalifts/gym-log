const { open, check } = require("../lib.js");
// Progress, Review: a week in which the person is ill, or skipped every session, said "0 of 0 planned sessions done this week".
(async () => {
  const h = await open({ now: "2027-01-10T10:00:00", hash: "#progress/review", token: true }); await h.page.waitForTimeout(500);
  const card = () => h.page.evaluate(() => (document.querySelector('[data-ri="5"]')?.textContent || "").replace(/\s+/g, " "));
  const w = await h.ev('(() => { const x = rows.find(y => y.week === 1 && y.day); x.s[0] = { ...x.s[0], reps: "8", load: "60", rir: "2" }; render(); return planFor(today0())?.week || week; })()');
  const before = await card(); check("CONTROL a week with sessions shows its numbers", /0 of [1-9] planned sessions done this week/.test(before), before.slice(0, 160));
  await h.ev(`(settings.rvMiss = Object.fromEntries(weekCodes().map(c => [${w} + "|" + c, "skip"])), render(), 1)`); let t = await card(); check("every session skipped", /You skipped every session this week\./.test(t) && /Planned sessions ?skipped/.test(t) && !/0 of 0/.test(t), t.slice(0, 160)); const pg = await h.page.evaluate(() => document.querySelector("#view").textContent); check("the page shows no 0 of 0", !/(^|\D)0 of 0(?!\d)/.test(pg), (pg.match(/.{40}\D0 of 0(?!\d).{0,20}/) || [])[0]);
  await h.ev('(settings.rvMiss = {}, settings.illLog = [["2027-01-02", "2027-01-12"]], render(), 1)'); t = await card(); check("ill for the full week", /Planned sessions ?marked ill/.test(t) && /You are marked ill, so no sessions count this week\./.test(t) && !/0 of 0/.test(t), t.slice(0, 160));
  await h.ev(`(settings.rvMiss = { [${w} + "|" + weekCodes()[0]]: "skip" }, render(), 1)`); t = await card(); check("ill and one skipped", /No sessions count this week\./.test(t), t.slice(0, 160));
  check("no page errors", !h.errs.length, h.errs); process.exit();
})();
