// TL14 (Kyle 18 Dec 23:26): phone Today = a ring row for progress and the day as a timeline. Notices are rows inside their step's box.
const { open } = require("../lib.js");
let fail = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fail++; };
(async () => {
  const h = await open({ hash: "#today", now: "2026-12-17T09:00:00" });
  await h.page.setViewportSize({ width: 390, height: 844 }); await h.page.waitForTimeout(900);
  const snap = () => h.page.evaluate(() => { const q = s => [...document.querySelectorAll(s)], cs = e => getComputedStyle(e);
    return { rings: q(".tprog .tprogr>div").map(d => d.className + "|" + d.querySelector("em").textContent), nodes: q(".tline .tnode").map(n => n.dataset.node + (n.classList.contains("now") ? "*" : "")),
      inNode: q(".tnode").map(n => n.dataset.node + ":" + (n.querySelector(".tslot>.plancard") ? "plan" : n.querySelector(".tslot>details.sec") ? n.querySelector("details.sec").dataset.sec : "")),
      flat: q("#view>details.sec").length, dayprog: q(".dayprog").length, nudge: q("#view .nudge").length, tickW: q(".tslot details.sec .tick").map(e => e.getBoundingClientRect().width).join(),
      shadow: q(".tslot>details.sec, .tslot>.plancard").map(e => cs(e).boxShadow !== "none").join(), track: cs(document.querySelector(".tring circle")).stroke, arc: q(".tring circle+circle").map(e => cs(e).stroke),
      off: q(".tring circle+circle").map(e => +e.getAttribute("stroke-dashoffset") > 0), notes: q(".tnote").map(e => (e.closest(".tnode") || {}).dataset?.node + ":" + e.querySelector("b").textContent + "|" + e.querySelector("em").textContent), over: document.documentElement.scrollWidth > innerWidth }; });
  let a = await snap();
  ok(a.rings.length === 4 && /c-morning/.test(a.rings[0]) && /c-session\|To do/.test(a.rings[1]), "4 rings: Morning, Session, Training, Food (" + a.rings.join("; ") + ")");
  ok(a.nodes.join() === "morning*,session,training,day", "the timeline has 4 steps and Morning is now at 09:00 (" + a.nodes.join() + ")");
  ok(a.inNode.join() === "morning:morning,session:plan,training:training,day:day", "each step holds its box");
  ok(a.flat === 0 && a.dayprog === 0 && a.nudge === 0, "the old progress chips and loose notice cards are gone");
  ok(a.tickW === "1,1,1", "the n/tot counts are not shown in the boxes (still read by screen readers)");
  ok(a.shadow === "true,true,true,true" && new Set(a.arc).size === 4, "each box has a shadow and each ring its own colour");
  ok(a.off.every(Boolean) && a.track !== a.arc[0], "empty rings show only the grey track");
  ok(!a.over, "no sideways scroll");
  // Kyle 19 Dec: a step's dot is filled in its colour when the step is done, hollow until then (the "now" step is not filled)
  const dots = () => h.page.evaluate(() => [...document.querySelectorAll(".tline .tnode")].map(n => { const d = getComputedStyle(n.querySelector(".tdot")); return n.dataset.node + ":" + (d.backgroundColor === d.borderTopColor ? "full" : "hollow"); }).join());
  let d0 = await dots();
  ok(d0 === "morning:hollow,session:hollow,training:hollow,day:hollow", "every dot is hollow before anything is done, Morning too while it is now (" + d0 + ")");
  await h.ev('document.querySelector("details.sec[data-sec=morning] [data-act=skiprest]").click(); 1'); await h.page.waitForTimeout(400); d0 = await dots();
  ok(d0 === "morning:full,session:hollow,training:hollow,day:hollow", "the Morning dot fills in cyan when Morning is done (" + d0 + ")");
  d0 = await h.ev('ls.set(skipKey(tDay), []); updateSecTicks(); document.querySelector(".tnode[data-node=morning]").classList.contains("done")');
  ok(d0 === false, "the dot also follows the count when fields change with no full redraw");
  await h.ev('render(); 1'); await h.page.waitForTimeout(300);
  await h.ev('document.querySelector("details.sec[data-sec=morning] [data-act=skiprest]").click(); 1'); await h.page.waitForTimeout(400);
  await h.ev('document.querySelector("details.sec[data-sec=morning] [data-act=unskip]").click(); 1'); await h.page.waitForTimeout(400); d0 = await dots();
  ok(d0.startsWith("morning:hollow"), "the Morning dot is hollow again after Undo (" + d0 + ")");
  await h.ev('rows.filter(x => x.week === 1 && x.day === "D4").forEach(x => { x.load = "60"; x.s.forEach(z => { z.reps = "10"; z.rir = "2"; }); }); settings.source = "Whoop"; isPR = () => true; render(); 1');
  await h.page.waitForTimeout(600); a = await snap();
  ok(a.notes.some(n => /^morning:Import last night's Whoop data/.test(n)), "the Whoop row is inside the Morning box when the wearable is Whoop");
  ok(a.notes.some(n => /^session:\d+ new bests? recently\|Tap to view them\.$/.test(n)), "the new bests row is inside the Session box, with no exercise list (" + a.notes.join("; ") + ")");
  await h.ev('settings.source = "None"; render(); 1'); await h.page.waitForTimeout(400); a = await snap();
  ok(!a.notes.some(n => /Whoop/.test(n)), "no Whoop row for a person with no wearable");
  await h.ev('document.querySelector("details.sec[data-sec=morning] input").focus(); 1');
  ok(!h.errs.length, "no page errors " + h.errs.join(" | "));
  await h.page.screenshot({ path: "/tmp/tl-app.png" });
  await h.browser.close(); process.exit(fail ? 1 : 0);
})();
