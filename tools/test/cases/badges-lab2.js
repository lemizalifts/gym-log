// Badges, Kyle's lab 2 picks: BD3 fill toward a locked badge, BD4 tremble removed (Kyle 16 Dec), BD5 family metal level, BD6 new badges, BD8 tap to flip.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ hash: "#progress" });
  await h.page.waitForTimeout(1200); await h.page.click("[data-plo=bd] > summary");   // US46: on the phone the badges are one line, which stays open after a redraw
  // log week 1 day 1 by script so some badges are earned and others are part way
  await h.ev('rows.filter(x => x.week === 1 && x.day === "D1").forEach(x => { x.load = "60"; x.s.forEach(z => { z.reps = "10"; z.rir = "2"; }); }); render(); 1');
  await h.page.waitForTimeout(800);
  const B = JSON.parse(await h.ev("JSON.stringify(badges())"));
  ok(B.every(b => b.length === 6 && b[4] >= 0 && b[4] <= 1), "every badge has a progress value from 0 to 1");
  ok(B.filter(b => b[2]).every(b => b[4] === 1), "earned badges are full");
  ok(["Comeback", "Deep end", "Tag team", "First 100 kg lift"].every(n => B.some(b => b[1] === n && b[0] === "Milestones")), "4 new Milestones badges are there");
  ok(!B.some(b => /dawn/i.test(b[1])), "no Dawn patrol (the Log has no time of day)");
  ok(B.filter(b => !b[2] && b[0] !== "Blocks" && b[1] !== "Comeback").every(b => b[5]), "locked badges carry their rule and number");
  const r = await h.page.evaluate(() => { const L = [...document.querySelectorAll(".badge.lock")]; return { n: L.length, filled: L.filter(b => +getComputedStyle(b).getPropertyValue("--p") > 0).length, near: document.querySelectorAll(".badge.near").length, lv: [...document.querySelectorAll(".bdlv")].map(e => e.textContent) }; });
  ok(r.n > 0 && r.filled > 0, `locked badges show a fill (${r.filled} of ${r.n})`);
  ok(r.lv.length > 0 && r.lv.every(t => ["Bronze", "Silver", "Gold", "Prism"].includes(t)), "families show a metal level: " + r.lv.join(", "));
  ok(r.near === 0, "no badge trembles (Kyle 16 Dec)");
  ok(await h.page.evaluate(() => [...document.querySelectorAll(".badge")].every(b => { const a = getComputedStyle(b).animationName; return a === "none" || a === ""; })), "no badge shakes");
  await h.page.evaluate(() => { const d = document.querySelector(".bdall"); if (d) d.open = true; });   // 1.153.0: single badges sit in the "See every badge" fold
  const fl = await h.page.$(".badge[data-bflip]");
  ok(!!fl, "badges can be tapped to flip");
  if (fl) { await fl.click(); await h.page.waitForTimeout(500);
    ok(await fl.evaluate(b => b.classList.contains("flip") && getComputedStyle(b.querySelector(".bb")).display !== "none" && getComputedStyle(b.querySelector(".bf")).display !== "none"), "the row opens how it is earned and keeps the name (RW89, 19 Dec)");
    await fl.click(); await h.page.waitForTimeout(500);
    ok(await fl.evaluate(b => !b.classList.contains("flip")), "a second tap flips it back"); }
  ok(+(await h.ev("BADGE_VER")) >= 5, "badge version raised so the new ones do not pop up for old logs");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  console.log(fail ? fail + " FAILED" : "all passed"); process.exit(fail ? 1 : 0);
})();
