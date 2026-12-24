// The hunger answer (Daily BL) and session times (BM to BP) stay on the phone when a check-in save reads its row back.
const { open, check } = require("../lib.js"), F = require("../fakesheet.js");
(async () => {
  const S = F.make(JSON.parse(JSON.stringify(require("../seed.json")))), h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true, google: S.handler });
  await h.page.waitForTimeout(2500); const i = await h.ev("dailyIndexFor(today0())"), cell = c => (S.get("Daily", 6 + i) || [])[c], on = c => h.ev(`dval(${i}, "${c}")`);
  await h.ev('queueCell("BL", "4", null); 1'); for (let t = 0; t < 40 && cell(63) !== "4"; t++) await h.page.waitForTimeout(150); await h.page.waitForTimeout(900);
  check("the hunger answer is in the sheet and still on the phone after its save", cell(63) === "4" && await on("BL") === "4", [cell(63), await on("BL")]);
  S.set("Daily", 6 + i, 67, "18:05"); await h.ev('queueCell("I", "80", null); 1'); for (let t = 0; t < 40 && cell(8) !== "80"; t++) await h.page.waitForTimeout(150); await h.page.waitForTimeout(900);
  check("a second save keeps hunger and reads BP, the last column of the row", await on("BL") === "4" && await on("BP") === "18:05" && await on("I") === "80", [await on("BL"), await on("BP"), await on("I")]);
  check("no errors", !h.errs.length, h.errs); await h.browser.close();
})();
