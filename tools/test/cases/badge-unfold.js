// RW124 look B (Kyle 21 Dec): removing modifiers on Train. The removed badges must be seen leaving: the row is saved when the
// drawer opens, because each toggle redraws the card behind the drawer. Checks 4 -> 2 (tiles open into labels), 5 -> 3 (stay tiles),
// a swap at 4, a reopen while the unfold still runs, and a row of 3 tiles where the third is a split superset badge.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
const row = (h, i) => h.page.evaluate(i => { const t = document.querySelector(`.card[data-i="${i}"] .tags`); return { compact: t.classList.contains("compact"), k: [...t.querySelectorAll(".mb")].map(b => [...b.classList].find(c => /^mb-/.test(c))) }; }, i);
(async () => {
  for (const [from, rm, left, tiles] of [[["LP", "DS", "RP", "BFR"], ["DS", "RP"], ["mb-lp", "mb-bfr"], false], [["LP", "SH", "DS", "RP", "BFR"], ["SH", "DS"], ["mb-lp", "mb-rp", "mb-bfr"], true]]) {
    {
      const h = await open({ hash: "#train" }); await h.page.waitForTimeout(1000);
      const i = await h.ev(`+document.querySelector("#view .card[data-i]").dataset.i`);
      await h.ev(`setMods(rows[${i}], ${JSON.stringify(from)}); 1`); await h.page.waitForTimeout(300);
      await h.page.click(`.card[data-i="${i}"] [data-a=mods]`); await h.page.waitForTimeout(500);
      for (const k of rm) { await h.page.click(`#modsheet [data-k=${k}]`); await h.page.waitForTimeout(200); }
      await h.page.click("#modsheet [data-act=modclose]"); await h.page.waitForTimeout(150);
      const a = await row(h, i);
      ok(a.compact && a.k.length === from.length, `${from.length}->${left.length}: right after closing, all ${from.length} tiles are still there (${a.k.join(" ")})`);
      await h.page.waitForTimeout(3500);
      const b = await row(h, i);
      ok(b.compact === tiles && b.k.join() === left.join() , `${from.length}->${left.length}: ends as ${tiles ? "tiles" : "labels"} ${left.join(" ")} (${b.k.join(" ")}, compact ${b.compact})`);
      ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
      await h.browser.close();
    }
  }
  { // a swap at 4 badges: SH off, BFR on; the count stays 4 but SH must still be seen leaving (review on PR 362)
    const h = await open({ hash: "#train" }); await h.page.waitForTimeout(1000);
    const i = await h.ev(`+document.querySelector("#view .card[data-i]").dataset.i`);
    await h.ev(`setMods(rows[${i}], ["LP","SH","DS","RP"]); 1`); await h.page.waitForTimeout(300);
    await h.page.click(`.card[data-i="${i}"] [data-a=mods]`); await h.page.waitForTimeout(500);
    for (const k of ["SH", "BFR"]) { await h.page.click(`#modsheet [data-k=${k}]`); await h.page.waitForTimeout(200); }
    await h.page.click("#modsheet [data-act=modclose]"); await h.page.waitForTimeout(150);
    const a = await row(h, i); ok(a.k.includes("mb-sh"), "swap at 4: the removed badge is still there right after closing (" + a.k.join(" ") + ")");
    await h.page.waitForTimeout(3000); const b = await row(h, i);
    ok(b.compact && b.k.join() === "mb-lp,mb-ds,mb-rp,mb-bfr", "swap at 4: ends as 4 tiles with the new badge (" + b.k.join(" ") + ")");
    ok(!h.errs.length, "no page errors " + h.errs.join(" | ")); await h.browser.close(); }
  { // reopen while the unfold runs: the removed badges must not come back
    const h = await open({ hash: "#train" }); await h.page.waitForTimeout(1000);
    const i = await h.ev(`+document.querySelector("#view .card[data-i]").dataset.i`);
    await h.ev(`setMods(rows[${i}], ["LP","SH","DS","RP","BFR"]); 1`); await h.page.waitForTimeout(300);
    await h.page.click(`.card[data-i="${i}"] [data-a=mods]`); await h.page.waitForTimeout(500);
    for (const k of ["SH", "DS"]) { await h.page.click(`#modsheet [data-k=${k}]`); await h.page.waitForTimeout(200); }
    await h.page.click("#modsheet [data-act=modclose]"); await h.page.waitForTimeout(300);
    await h.page.click(`.card[data-i="${i}"] [data-a=mods]`); await h.page.waitForTimeout(500);
    await h.page.click(`#modsheet [data-k=RP]`); await h.page.waitForTimeout(200);
    await h.page.click("#modsheet [data-act=modclose]"); await h.page.waitForTimeout(150);
    const a = await row(h, i); ok(a.k.join() === "mb-lp,mb-rp,mb-bfr", "reopen mid-unfold: right after the second close only LP RP BFR are there (" + a.k.join(" ") + ")");
    await h.page.waitForTimeout(3000); const b = await row(h, i); ok(!b.compact && b.k.join() === "mb-lp,mb-bfr", "reopen mid-unfold: ends as labels LP BFR (" + b.k.join(" ") + ")");
    ok(!h.errs.length, "no page errors " + h.errs.join(" | ")); await h.browser.close(); }
  { // 2 modifiers + a split superset badge = tiles (the SS badge counts but sits outside the row); removing one modifier must still show it leaving
    const h = await open({ hash: "#train" }); await h.page.waitForTimeout(1000);
    const i = await h.ev(`+document.querySelector("#view .card[data-i]").dataset.i`);
    await h.ev(`setMods(rows[${i}], ["LP","DS"]); 1`); await h.page.waitForTimeout(300);
    await h.ev(`(() => { const x = rows[${i}], n = x.name + " (SS-Z)"; D.log[x.r - 5][2] = n; digest(); render(); return n; })()`); await h.page.waitForTimeout(400);
    const s0 = await row(h, i);
    if (!s0.compact) console.log("SKIP split superset: the row did not show tiles (" + s0.k.join(" ") + ")");
    else { await h.page.click(`.card[data-i="${i}"] [data-a=mods]`); await h.page.waitForTimeout(500); await h.page.click(`#modsheet [data-k=DS]`); await h.page.waitForTimeout(200);
      await h.page.click("#modsheet [data-act=modclose]"); await h.page.waitForTimeout(150);
      const a = await row(h, i); ok(a.compact && a.k.includes("mb-ds"), "split superset: the DS tile is still there right after closing (" + a.k.join(" ") + ")"); }
    ok(!h.errs.length, "no page errors " + h.errs.join(" | ")); await h.browser.close(); }
  console.log(fail ? fail + " FAILED" : "all passed"); process.exit(fail ? 1 : 0);
})();
