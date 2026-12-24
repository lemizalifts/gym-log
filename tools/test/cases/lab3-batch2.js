// Lab 3 picks, batch 2. SI5: the "sign-in ran out" notice is one slim bar with a key. TY17: the week number on Today sits in a ring that fills by days done.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ hash: "#today", now: "2026-12-16T09:00:00" });   // week 1: the test logs a week 1 day, so the real date (week 2 from 21 Dec) must not be used
  await h.page.waitForTimeout(900);
  const ring = () => h.page.evaluate(() => { const r = document.querySelector("#top .wkring"); return r ? { p: +r.style.getPropertyValue("--p"), t: r.textContent, sub: document.querySelector("#top .sub").textContent, w: r.getBoundingClientRect().width } : null; });
  let r = await ring();
  ok(r && /Week \d+/.test(r.sub.replace(/\s+/g, " ")), "the header still reads Week and the number (" + (r && r.sub) + ")");
  ok(r && r.p === 0 && r.w === 18, "the ring is empty when no day of the week is logged");
  await h.ev('rows.filter(x => x.week === 1 && x.day === "D1").forEach(x => { x.load = "60"; x.s.forEach(z => { z.reps = "10"; z.rir = "2"; }); }); render(); 1');
  await h.page.waitForTimeout(500);
  r = await ring(); const n = +(await h.ev('["D1","D2","D3","D4","D5","D6"].filter(d => dayRows(1, d).length).length'));
  ok(r && Math.abs(r.p - 1 / n) < 0.002, "one logged day of " + n + " fills 1/" + n + " of the ring (" + (r && r.p) + ")");
  await h.ev("signInBanner(); 1"); await h.page.waitForTimeout(1300);
  const b = await h.page.evaluate(() => { const e = document.querySelector("#banner .authbar"); if (!e) return null; const c = getComputedStyle(e.querySelector("svg")); return { h: e.getBoundingClientRect().height, act: e.dataset.act, txt: e.textContent.trim(), tag: e.tagName, tr: c.transform, old: !!document.querySelector("#banner .msg") }; });
  ok(b && b.tag === "BUTTON" && b.act === "reauth" && !b.old, "the notice is one button that signs in again");
  ok(b && b.h <= 40, "the bar is slim (" + (b && Math.round(b.h)) + " px high)");
  ok(b && /sign-in ran out/.test(b.txt), "the bar says what happened");
  ok(b && b.tr !== "none" && b.tr !== "matrix(1, 0, 0, 1, 0, 0)", "the key has turned");
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.page.screenshot({ path: "/tmp/b2.png" });
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
